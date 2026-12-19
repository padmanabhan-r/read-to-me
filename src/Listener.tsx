import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import usePresence from "@convex-dev/presence/react";
import { api } from "../convex/_generated/api";
import { errorText } from "./lib/memberKey";
import { pageWords } from "./lib/follow";
import { StoryPage } from "./StoryPage";
import type { RoomData } from "./Room";

// The grandparent's screen: the same page, lighting up as the child reads.
export function Listener({ code, memberKey, room }: { code: string; memberKey: string; room: RoomData }) {
  const people = usePresence(api.presence, code, memberKey);
  const cheers = useQuery(api.rooms.cheers);
  const nudge = useMutation(api.rooms.nudge);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { story } = room;

  const reader = room.members.find((m) => m.role === "reader");
  const readerHere = (people ?? []).some((p) => p.online && p.userId === reader?.id);
  const pageDone = room.word > 0 && room.word >= pageWords(story.pages[room.page]).length;
  const theEnd = pageDone && room.page === story.pages.length - 1;

  async function send(kind: "cheer" | "word", text: string) {
    setError(null);
    try {
      await nudge({ code, memberKey, kind, text });
      setSent(kind === "word" ? `Showing "${text}" to ${room.readerName}` : `Sent "${text}"`);
      setTimeout(() => setSent(null), 2500);
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <section className="mx-auto w-full max-w-3xl px-5 py-6 sm:py-10">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl leading-tight font-extrabold sm:text-3xl">{story.title}</h1>
          <p className="mt-1 text-soft">
            Page {room.page + 1} of {story.pages.length}
          </p>
        </div>
        <p className="flex items-center gap-2 text-lg font-semibold" role="status">
          <span className={`h-3 w-3 rounded-full ${readerHere ? "bg-leaf" : "bg-line"}`} aria-hidden />
          {people === undefined ? "" : readerHere ? `${room.readerName} is reading to you` : `${room.readerName} isn't here yet`}
        </p>
      </div>

      <div className="mt-6 rounded-3xl border-2 border-line bg-card p-6 sm:p-10">
        <StoryPage
          text={story.pages[room.page]}
          read={room.word}
          showNext={readerHere}
          onWord={(w) => void send("word", w)}
        />
      </div>
      <p className="mt-3 text-soft">Tap a word to show it big on {room.readerName}'s screen.</p>

      {theEnd && (
        <p className="mt-6 rounded-3xl bg-glow p-6 text-center text-2xl font-extrabold">
          {room.readerName} read the whole story!
        </p>
      )}

      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Send a cheer">
        {(cheers ?? []).map((c) => (
          <button
            key={c}
            className="h-12 rounded-full border-2 border-line bg-card px-5 text-lg font-bold hover:border-sun"
            onClick={() => void send("cheer", c)}
          >
            {c}
          </button>
        ))}
      </div>
      <p className="mt-3 min-h-6 font-semibold text-leaf" role="status">
        {sent}
      </p>
      {error && <p className="text-red-700">{error}</p>}
    </section>
  );
}
