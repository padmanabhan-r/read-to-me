import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { reportProblem } from "./sentry";

// Live voice between the reader and each listener, browser to browser. Convex
// only carries the setup messages (see convex/signals.ts); the voices travel
// directly between the two devices and are never recorded.
//
// The reader's browser starts each call; a listener's browser answers. Either
// side can switch its voice off at any time. Each call also carries a video
// lane from the start, so a camera can be switched on and off without setting
// the call up again. A listener talks while holding a button, so their voice
// never reaches the reader's microphone by accident while the child reads.

export type VoiceMember = { id: string; name: string; role: "reader" | "listener"; voice: boolean };
export type VoiceState = "off" | "starting" | "on";

type Peer = { pc: RTCPeerConnection; sid: string; audio: HTMLAudioElement; pending: RTCIceCandidateInit[] };
type Message =
  | { t: "offer" | "answer"; sid: string; sdp: RTCSessionDescriptionInit }
  | { t: "ice"; sid: string; c: RTCIceCandidateInit }
  | { t: "cam" | "hold"; sid: string; on: boolean }
  | { t: "hello" }
  | { t: "bye" };

const ICE_SERVERS: RTCIceServer[] = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];

const videoSender = (pc: RTCPeerConnection) =>
  pc.getTransceivers().find((t) => t.receiver.track.kind === "video")?.sender;

export function useVoice({
  code,
  memberKey,
  me,
  members,
  online,
}: {
  code: string;
  memberKey: string;
  me: { id: string; role: "reader" | "listener" };
  members: VoiceMember[];
  online: Set<string>;
}) {
  const setVoice = useMutation(api.signals.setVoice);
  const sendSignal = useMutation(api.signals.send);
  const ack = useMutation(api.signals.ack);
  const inbox = useQuery(api.signals.inbox, { code, memberKey });

  const [state, setState] = useState<VoiceState>("off");
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState<string[]>([]);
  const [retry, setRetry] = useState(0);
  const [cam, setCam] = useState<VoiceState>("off");
  const [localVideo, setLocalVideo] = useState<MediaStream | null>(null);
  const [remoteVideo, setRemoteVideo] = useState<Record<string, MediaStream>>({});
  const [remoteCam, setRemoteCam] = useState<Record<string, boolean>>({});
  const [remoteHold, setRemoteHold] = useState<Record<string, boolean>>({});
  const [held, setHeld] = useState(false);
  const camTrack = useRef<MediaStreamTrack | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const peers = useRef(new Map<string, Peer>());
  const handled = useRef(new Set<string>());
  const queue = useRef(Promise.resolve());
  const isReader = me.role === "reader";
  const holdToTalk = !isReader;
  const on = state === "on";

  // Whoever this browser should be talking to right now.
  const targets = on
    ? members
        .filter((m) => m.id !== me.id && m.voice && online.has(m.id) && (isReader ? m.role === "listener" : m.role === "reader"))
        .map((m) => m.id)
        .sort()
    : [];
  const targetKey = targets.join(",");

  const send = useCallback(
    (to: string, msg: Message) =>
      void sendSignal({ code, memberKey, to: to as Id<"members">, data: JSON.stringify(msg) }).catch(() => {}),
    [code, memberKey, sendSignal],
  );

  const refreshConnected = useCallback(() => {
    setConnected([...peers.current].filter(([, p]) => p.pc.connectionState === "connected").map(([id]) => id));
  }, []);

  const closePeer = useCallback(
    (id: string, tell: boolean) => {
      const p = peers.current.get(id);
      if (!p) return;
      peers.current.delete(id);
      p.pc.onconnectionstatechange = null;
      p.pc.close();
      p.audio.srcObject = null;
      if (tell) send(id, { t: "bye" });
      const drop = <T,>(r: Record<string, T>) => {
        const next = { ...r };
        delete next[id];
        return next;
      };
      setRemoteVideo(drop);
      setRemoteCam(drop);
      setRemoteHold(drop);
      refreshConnected();
    },
    [send, refreshConnected],
  );

  const makePeer = useCallback(
    (id: string, sid: string) => {
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      const audio = new Audio();
      audio.autoplay = true;
      const peer: Peer = { pc, sid, audio, pending: [] };
      for (const track of stream.current?.getTracks() ?? []) pc.addTrack(track, stream.current!);
      if (isReader) {
        // The caller opens the video lane; the camera fills it whenever it is on.
        const lane = pc.addTransceiver("video", { direction: "sendrecv" });
        if (camTrack.current) void lane.sender.replaceTrack(camTrack.current);
      }
      pc.ontrack = (e) => {
        if (e.track.kind === "video") {
          setRemoteVideo((v) => ({ ...v, [id]: new MediaStream([e.track]) }));
          return;
        }
        audio.srcObject = new MediaStream([e.track]);
        void audio.play().catch(() => {});
      };
      pc.onicecandidate = (e) => {
        if (e.candidate) send(id, { t: "ice", sid, c: e.candidate.toJSON() });
      };
      pc.onconnectionstatechange = () => {
        refreshConnected();
        if (pc.connectionState === "connected") send(id, { t: "cam", sid, on: camTrack.current !== null });
        if (pc.connectionState === "failed") reportProblem("voice", new Error("Voice connection failed"));
        if (pc.connectionState === "failed" && isReader) {
          closePeer(id, true);
          setTimeout(() => setRetry((r) => r + 1), 2000);
        }
      };
      peers.current.set(id, peer);
      if (import.meta.env.DEV) (window as unknown as { __voicePeers?: unknown }).__voicePeers = peers.current;
      return peer;
    },
    [send, closePeer, refreshConnected, isReader],
  );

  // The reader calls every listener who has their voice on; anyone who leaves
  // or switches off is hung up on.
  useEffect(() => {
    const wanted = new Set(targetKey ? targetKey.split(",") : []);
    for (const id of [...peers.current.keys()]) if (!wanted.has(id)) closePeer(id, isReader);
    if (!isReader) {
      // Let the reader know we're ready, so it calls us.
      for (const id of wanted) if (!peers.current.has(id)) send(id, { t: "hello" });
      return;
    }
    for (const id of wanted) {
      if (peers.current.has(id)) continue;
      const peer = makePeer(id, crypto.randomUUID());
      void (async () => {
        try {
          await peer.pc.setLocalDescription(await peer.pc.createOffer());
          send(id, { t: "offer", sid: peer.sid, sdp: peer.pc.localDescription!.toJSON() });
        } catch (err) {
          reportProblem("voice", err, "offer");
          closePeer(id, false);
        }
      })();
    }
  }, [targetKey, retry, isReader, makePeer, closePeer, send]);

  // Setup messages from the other side, handled one at a time in order.
  useEffect(() => {
    if (!inbox || inbox.length === 0) return;
    const fresh = inbox.filter((s) => !handled.current.has(s.id));
    if (fresh.length === 0) return;
    fresh.forEach((s) => handled.current.add(s.id));
    void ack({ code, memberKey, ids: fresh.map((s) => s.id) }).catch(() => {});
    for (const s of fresh) {
      queue.current = queue.current
        .then(() => handle(s.from, JSON.parse(s.data) as Message))
        .catch((err: unknown) => reportProblem("voice", err, "setup message"));
    }

    async function handle(from: string, msg: Message) {
      const peer = peers.current.get(from);
      if (msg.t === "bye") return closePeer(from, false);
      if (msg.t === "hello") {
        if (isReader && on) {
          closePeer(from, false);
          setRetry((r) => r + 1);
        }
        return;
      }
      if (msg.t === "offer") {
        if (isReader || !on) return;
        if (peer) closePeer(from, false);
        const p = makePeer(from, msg.sid);
        await p.pc.setRemoteDescription(msg.sdp);
        const lane = p.pc.getTransceivers().find((t) => t.receiver.track.kind === "video");
        if (lane) {
          lane.direction = "sendrecv";
          if (camTrack.current) await lane.sender.replaceTrack(camTrack.current);
        }
        await p.pc.setLocalDescription(await p.pc.createAnswer());
        send(from, { t: "answer", sid: msg.sid, sdp: p.pc.localDescription!.toJSON() });
        for (const c of p.pending.splice(0)) await p.pc.addIceCandidate(c);
        return;
      }
      if (!peer || peer.sid !== msg.sid) return;
      if (msg.t === "cam") return setRemoteCam((c) => ({ ...c, [from]: msg.on }));
      if (msg.t === "hold") return setRemoteHold((h) => ({ ...h, [from]: msg.on }));
      if (msg.t === "answer") {
        if (peer.pc.signalingState !== "have-local-offer") return;
        await peer.pc.setRemoteDescription(msg.sdp);
        for (const c of peer.pending.splice(0)) await peer.pc.addIceCandidate(c);
        return;
      }
      if (msg.t !== "ice") return;
      if (peer.pc.remoteDescription) await peer.pc.addIceCandidate(msg.c);
      else peer.pending.push(msg.c);
    }
  }, [inbox, ack, code, memberKey, isReader, on, closePeer, makePeer, send]);

  const start = useCallback(async () => {
    setError(null);
    setState("starting");
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      // A listener's microphone stays closed until they hold the talk button.
      for (const t of stream.current.getAudioTracks()) t.enabled = !holdToTalk;
      await setVoice({ code, memberKey, on: true });
      setState("on");
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "NotAllowedError")) reportProblem("voice", err, "start");
      stream.current?.getTracks().forEach((t) => t.stop());
      stream.current = null;
      setState("off");
      setError(
        err instanceof DOMException && err.name === "NotAllowedError"
          ? "To talk, allow the microphone in your browser's settings."
          : "Talking isn't working on this device right now.",
      );
    }
  }, [code, memberKey, setVoice, holdToTalk]);

  // Hold to talk: the microphone opens while the button is held, and the
  // reader's screen shows that this person is talking.
  const hold = useCallback(
    (down: boolean) => {
      if (!holdToTalk || !stream.current) return;
      for (const t of stream.current.getAudioTracks()) t.enabled = down;
      setHeld(down);
      for (const [id, p] of peers.current) send(id, { t: "hold", sid: p.sid, on: down });
    },
    [holdToTalk, send],
  );

  const cameraOff = useCallback(() => {
    camTrack.current?.stop();
    camTrack.current = null;
    setLocalVideo(null);
    setCam("off");
    for (const [id, p] of peers.current) {
      void videoSender(p.pc)?.replaceTrack(null).catch(() => {});
      send(id, { t: "cam", sid: p.sid, on: false });
    }
  }, [send]);

  const cameraOn = useCallback(async () => {
    setError(null);
    setCam("starting");
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
      });
      const track = s.getVideoTracks()[0];
      camTrack.current = track;
      setLocalVideo(new MediaStream([track]));
      for (const [id, p] of peers.current) {
        await videoSender(p.pc)?.replaceTrack(track);
        send(id, { t: "cam", sid: p.sid, on: true });
      }
      setCam("on");
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "NotAllowedError")) reportProblem("voice", err, "camera");
      camTrack.current?.stop();
      camTrack.current = null;
      setLocalVideo(null);
      setCam("off");
      setError(
        err instanceof DOMException && err.name === "NotAllowedError"
          ? "To show your face, allow the camera in your browser's settings."
          : "The camera isn't working on this device right now.",
      );
    }
  }, [send]);

  const stop = useCallback(() => {
    cameraOff();
    setHeld(false);
    for (const id of [...peers.current.keys()]) closePeer(id, true);
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setState("off");
    void setVoice({ code, memberKey, on: false }).catch(() => {});
  }, [cameraOff, closePeer, code, memberKey, setVoice]);

  // A fresh page starts with the voice off, whatever was left behind.
  useEffect(() => {
    void setVoice({ code, memberKey, on: false }).catch(() => {});
    const all = peers.current;
    return () => {
      for (const p of all.values()) p.pc.close();
      all.clear();
      stream.current?.getTracks().forEach((t) => t.stop());
      camTrack.current?.stop();
    };
  }, [code, memberKey, setVoice]);

  const videos = Object.entries(remoteVideo)
    .filter(([id]) => remoteCam[id] && connected.includes(id))
    .map(([id, s]) => ({ id, stream: s }));
  const talking = Object.keys(remoteHold).filter((id) => remoteHold[id] && connected.includes(id));

  return {
    state,
    error,
    start,
    stop,
    connected,
    waitingFor: targets.length === 0,
    holdToTalk,
    held,
    hold,
    talking,
    cam,
    cameraOn,
    cameraOff,
    localVideo,
    videos,
  };
}
