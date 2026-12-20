import { useEffect, useRef } from "react";
import type { Voice } from "./Room";

// Faces in a corner while the story stays the main thing on screen: the other person's camera, and a small view of
// your own so you know what they see.
export function VideoTiles({ voice, names }: { voice: Voice; names: Record<string, string> }) {
  if (voice.videos.length === 0 && !voice.localVideo) return null;
  return (
    <div
      className={`pointer-events-none fixed right-3 z-30 flex flex-col items-end gap-2 ${
        voice.holdToTalk && voice.state === "on" ? "bottom-28" : "bottom-3"
      }`}
    >
      {voice.videos.map((v) => (
        <Tile key={v.id} stream={v.stream} label={names[v.id] ?? ""} className="w-40 sm:w-56" />
      ))}
      {voice.localVideo && <Tile stream={voice.localVideo} label="You" mirror className="w-24 sm:w-32" />}
    </div>
  );
}

function Tile({ stream, label, mirror, className }: { stream: MediaStream; label: string; mirror?: boolean; className: string }) {
  const el = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (el.current && el.current.srcObject !== stream) el.current.srcObject = stream;
  }, [stream]);
  return (
    <figure className={`relative m-0 overflow-hidden rounded-xl border-2 border-card bg-ink shadow-lg ${className}`}>
      {/* Sound plays through the call's own audio; the picture is muted so nothing is heard twice. */}
      <video ref={el} autoPlay playsInline muted className={`block aspect-[4/3] w-full object-cover ${mirror ? "-scale-x-100" : ""}`} />
      {label && (
        <figcaption className="absolute bottom-1 left-1 rounded-md bg-ink/70 px-1.5 text-xs font-bold text-white">{label}</figcaption>
      )}
    </figure>
  );
}

// The listener talks while holding this: on a phone a thumb on the button, on a computer the mouse or the space bar.
// Letting go, or the page losing focus, closes the microphone again.
export function HoldToTalk({ voice, readerName }: { voice: Voice; readerName: string }) {
  const { hold, held } = voice;
  useEffect(() => {
    const release = () => hold(false);
    const down = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "BUTTON" || t.isContentEditable)) return;
      e.preventDefault();
      hold(true);
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space") hold(false);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", release);
      release();
    };
  }, [hold]);

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 flex justify-center bg-gradient-to-t from-paper via-paper/90 to-transparent px-4 pt-6 pb-4">
      <button
        type="button"
        className={`h-16 w-full max-w-md touch-none rounded-full text-xl font-extrabold shadow-lg select-none ${
          held ? "scale-[0.98] bg-leaf text-white" : "bg-pink text-white"
        }`}
        aria-pressed={held}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          hold(true);
        }}
        onPointerUp={() => hold(false)}
        onPointerCancel={() => hold(false)}
        onLostPointerCapture={() => hold(false)}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if ((e.key === " " || e.key === "Enter") && !e.repeat) {
            e.preventDefault();
            hold(true);
          }
        }}
        onKeyUp={(e) => {
          if (e.key === " " || e.key === "Enter") hold(false);
        }}
      >
        {held ? `Talking to ${readerName}… let go to stop` : "Hold to talk"}
      </button>
    </div>
  );
}
