import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { errorText } from "./lib/memberKey";
import { minutesLabel, paceChange, wordsPerMinute } from "./lib/progress";
import { Cheers } from "./Listener";
import type { JoinedRoom } from "./Room";
import { StoryPicture } from "./lib/pictures";

// After the last word: what the reader did, on every screen in the room.
export function ProgressCard({ code, memberKey, room }: { code: string; memberKey: string; room: JoinedRoom }) {
  const history = useQuery(api.rooms.history, { code, memberKey });
  const startReading = useMutation(api.rooms.startReading);
  const closeBook = useMutation(api.rooms.closeBook);
  const [error, setError] = useState<string | null>(null);
  const reading = room.reading!;
  const isReader = room.me.role === "reader";

  const wpm = wordsPerMinute(reading.wordsRead, reading.readingMs);
  const before = (history ?? []).find((r) => r.id !== reading.id && r.finished);
  const change = paceChange(wpm, before ? wordsPerMinute(before.wordsRead, before.readingMs) : null);
  const practise = [...new Set([...reading.helpWords, ...reading.tricky])].slice(0, 10);

  async function run(fn: () => Promise<unknown>) {
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <section className="mx-auto w-full max-w-3xl px-5 py-8 sm:py-12">
      <div className="flow-root rounded-xl bg-glow p-6 sm:p-10">
        <StoryPicture storyId={reading.storyId} className="mb-5 max-w-md sm:float-right sm:mb-2 sm:ml-6 sm:w-60" />
        <p className="text-lg font-bold">The end!</p>
        <h1 className="mt-1 text-3xl leading-tight font-extrabold sm:text-4xl">
          {room.readerName} read {reading.title}
        </h1>

        <dl className="mt-6 grid grid-cols-3 gap-2 sm:gap-3">
          <Stat label="words read aloud" value={String(reading.wordsRead)} />
          <Stat label="of reading" value={minutesLabel(reading.readingMs)} />
          <Stat label="words a minute" value={wpm ? String(wpm) : "–"} />
        </dl>
        <p className="mt-4 text-lg font-semibold">
          {change ?? (before ? "" : "The first story in this reading room. Here's to many more!")}
        </p>

        {practise.length > 0 && (
          <div className="mt-6">
            <h2 className="text-lg font-bold">Words to practise</h2>
            <ul className="mt-2 flex flex-wrap gap-2">
              {practise.map((w) => (
                <li key={w} className="rounded-full bg-card px-4 py-2 font-story text-xl">
                  {w}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {isReader ? (
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            className="h-14 rounded-xl bg-pink px-6 text-lg font-bold text-white"
            onClick={() => void run(() => startReading({ code, memberKey, storyId: reading.storyId }))}
          >
            Read it again
          </button>
          <button
            className="h-14 rounded-xl border-2 border-ink px-6 text-lg font-bold"
            onClick={() => void run(() => closeBook({ code, memberKey }))}
          >
            Pick another story
          </button>
        </div>
      ) : (
        <div className="mt-6">
          <p className="text-lg font-bold">Tell {room.readerName} how they did</p>
          <Cheers code={code} memberKey={memberKey} readerName={room.readerName} />
        </div>
      )}
      {error && <p className="mt-3 text-red-700">{error}</p>}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col rounded-xl bg-card p-3 sm:p-4">
      <dt className="text-sm text-soft">{label}</dt>
      <dd className="order-first text-xl leading-tight font-extrabold sm:text-3xl">{value}</dd>
    </div>
  );
}
