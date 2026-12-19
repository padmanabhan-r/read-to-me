import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { reportProblem } from "./sentry";

// Live speech to text from the microphone, through AssemblyAI's streaming
// service. The server hands out a short-lived token; the audio goes straight
// from this browser to AssemblyAI and is never stored by this app.

export type ListenState = "off" | "starting" | "listening" | "error";

type Turn = { order: number; words: string[]; done: boolean };

const STREAM_URL = "wss://streaming.assemblyai.com/v3/ws";
// Stop on our own after this long with nothing heard, so a forgotten tab
// doesn't keep a stream open.
const QUIET_LIMIT_MS = 60_000;

export function useListening(options: {
  getToken: () => Promise<string>;
  keyTerms: string[];
  onTurn: (turn: Turn) => void;
}) {
  const [state, setState] = useState<ListenState>("off");
  const [error, setError] = useState<string | null>(null);
  const onTurn = useRef(options.onTurn);
  useLayoutEffect(() => {
    onTurn.current = options.onTurn;
  });
  const parts = useRef<{
    ws?: WebSocket;
    stream?: MediaStream;
    audio?: AudioContext;
    quietTimer?: ReturnType<typeof setTimeout>;
  }>({});

  const stop = useCallback(() => {
    const p = parts.current;
    parts.current = {};
    if (p.quietTimer) clearTimeout(p.quietTimer);
    if (p.ws) {
      const ws = p.ws;
      ws.onmessage = null;
      ws.onclose = null;
      if (ws.readyState === WebSocket.OPEN) {
        // Ends the session at once; an open one keeps billing.
        ws.send(JSON.stringify({ type: "Terminate" }));
        setTimeout(() => ws.close(), 1000);
      } else {
        ws.close();
      }
    }
    p.stream?.getTracks().forEach((t) => t.stop());
    void p.audio?.close();
    setState((s) => (s === "error" ? s : "off"));
  }, []);

  const start = useCallback(async () => {
    if (parts.current.ws) return;
    setError(null);
    setState("starting");
    const p: typeof parts.current = {};
    parts.current = p;
    const fail = (message: string) => {
      stop();
      setError(message);
      setState("error");
    };
    try {
      const [token, stream] = await Promise.all([
        options.getToken(),
        navigator.mediaDevices.getUserMedia({
          audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
        }),
      ]);
      if (parts.current !== p) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      p.stream = stream;
      const audio = new AudioContext();
      p.audio = audio;
      await audio.audioWorklet.addModule("/pcm16-worklet.js");
      const source = audio.createMediaStreamSource(stream);
      const pcm = new AudioWorkletNode(audio, "pcm16");
      // Some browsers only run a node that leads somewhere; a silent gain keeps
      // it running without playing the reader's voice back to them.
      const mute = audio.createGain();
      mute.gain.value = 0;
      source.connect(pcm).connect(mute).connect(audio.destination);

      const params = new URLSearchParams({
        sample_rate: "16000",
        speech_model: "assemblyai-stt-3-7-realtime",
        token,
      });
      if (options.keyTerms.length > 0) params.set("keyterms_prompt", JSON.stringify(options.keyTerms));
      const ws = new WebSocket(`${STREAM_URL}?${params}`);
      ws.binaryType = "arraybuffer";
      p.ws = ws;

      const resetQuiet = () => {
        if (p.quietTimer) clearTimeout(p.quietTimer);
        p.quietTimer = setTimeout(stop, QUIET_LIMIT_MS);
      };
      ws.onopen = () => {
        setState("listening");
        resetQuiet();
        pcm.port.onmessage = (e: MessageEvent<ArrayBuffer>) => {
          if (ws.readyState === WebSocket.OPEN) ws.send(e.data);
        };
      };
      ws.onmessage = (e) => {
        const msg = JSON.parse(e.data as string) as {
          type: string;
          turn_order?: number;
          end_of_turn?: boolean;
          words?: { text: string }[];
        };
        if (msg.type === "Turn" && msg.words) {
          resetQuiet();
          onTurn.current({
            order: msg.turn_order ?? 0,
            words: msg.words.map((w) => w.text),
            done: Boolean(msg.end_of_turn),
          });
        }
      };
      ws.onclose = (e) => {
        if (parts.current !== p) return;
        if (e.code === 1000 || e.code === 1005) stop();
        else {
          reportProblem("listening", new Error(`Speech stream closed: ${e.code}`), e.reason);
          fail("Listening stopped. Tap the microphone to carry on.");
        }
      };
    } catch (err) {
      const denied = err instanceof DOMException && err.name === "NotAllowedError";
      if (!denied && !(err instanceof Error && "data" in err)) reportProblem("listening", err);
      fail(
        denied
          ? "The microphone is blocked. Allow it in the browser's address bar, then try again."
          : err instanceof Error && "data" in err
            ? String((err as { data: unknown }).data)
            : "Listening couldn't start. Please try again.",
      );
    }
  }, [options, stop]);

  useEffect(() => stop, [stop]);

  return { state, error, start, stop };
}
