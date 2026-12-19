import { useState } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { errorText } from "./lib/memberKey";
import { dayLabel, wordsPerMinute } from "./lib/progress";
import type { JoinedRoom } from "./Room";
import { StoryPicture } from "./lib/pictures";

// The family's bookshelf: the reader picks tonight's story; anyone in the room
// can bring in a new one for next time.
export function Shelf({ code, memberKey, room }: { code: string; memberKey: string; room: JoinedRoom }) {
  const shelf = useQuery(api.rooms.shelf, { code, memberKey });
  const startReading = useMutation(api.rooms.startReading);
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const isReader = room.me.role === "reader";

  async function open(storyId: string) {
    setOpening(storyId);
    setError(null);
    try {
      await startReading({ code, memberKey, storyId });
    } catch (err) {
      setError(errorText(err));
      setOpening(null);
    }
  }

  return (
    <section className="mx-auto w-full max-w-3xl px-5 py-8 sm:py-12">
      <h1 className="text-3xl leading-tight font-extrabold sm:text-4xl">
        {isReader ? `What shall we read, ${room.readerName}?` : `${room.readerName}'s bookshelf`}
      </h1>
      {!isReader && (
        <p className="mt-2 text-lg text-soft">
          {room.readerName} picks the story. You can bring one in for next time.
        </p>
      )}

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {(shelf ?? []).map((s) =>
          isReader ? (
            <button
              key={s.id}
              className="rounded-xl border-2 border-ink/35 bg-card p-4 text-left hover:border-ink disabled:opacity-60"
              onClick={() => void open(s.id)}
              disabled={opening !== null}
            >
              <StoryPicture storyId={s.id} className="mb-3" />
              <span className="block text-lg leading-snug font-bold">{s.title}</span>
              <span className="mt-1 block text-sm text-soft">{s.author}</span>
              <span className="mt-2 block text-sm text-soft">
                {opening === s.id ? "Opening…" : `${s.pages} pages`}
              </span>
            </button>
          ) : (
            <div key={s.id} className="rounded-xl border-2 border-ink/35 bg-card p-4">
              <StoryPicture storyId={s.id} className="mb-3" />
              <span className="block text-lg leading-snug font-bold">{s.title}</span>
              <span className="mt-1 block text-sm text-soft">{s.author}</span>
              <span className="mt-2 block text-sm text-soft">{s.pages} pages</span>
            </div>
          ),
        )}
      </div>
      {error && <p className="mt-3 text-red-700">{error}</p>}

      <AddStory code={code} memberKey={memberKey} />
      <ReadingSoFar code={code} memberKey={memberKey} />
    </section>
  );
}

function AddStory({ code, memberKey }: { code: string; memberKey: string }) {
  const fromLink = useAction(api.importStory.fromLink);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function bring() {
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const story = await fromLink({ url, code, memberKey });
      setDone(`"${story.title}" is on the shelf, ${story.pages} pages.`);
      setUrl("");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-8">
      <label htmlFor="story-link" className="text-lg font-bold">
        Bring in a story from a web page
      </label>
      <p className="mt-1 text-soft">Paste a link to a story, for example from Wikisource.</p>
      <div className="mt-3 flex max-w-xl flex-wrap gap-2">
        <input
          id="story-link"
          type="url"
          inputMode="url"
          className="h-12 min-w-0 flex-1 rounded-xl border-2 border-ink/35 bg-card px-4 focus:border-ink focus:outline-none"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://en.wikisource.org/wiki/…"
          autoComplete="off"
        />
        <button
          type="button"
          className="h-12 rounded-xl border-2 border-ink px-4 font-bold disabled:opacity-50"
          disabled={busy || !url.trim()}
          onClick={() => void bring()}
        >
          {busy ? "Reading the page…" : "Add to the shelf"}
        </button>
      </div>
      <p className="mt-2 min-h-6 font-semibold text-leaf" role="status">
        {done}
      </p>
      {error && <p className="text-red-700">{error}</p>}
    </div>
  );
}

function ReadingSoFar({ code, memberKey }: { code: string; memberKey: string }) {
  const history = useQuery(api.rooms.history, { code, memberKey });
  const [now] = useState(() => Date.now());
  if (!history || history.length === 0) return null;
  const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
  const week = history.filter((r) => r.at > weekAgo);
  const weekWords = week.reduce((n, r) => n + r.wordsRead, 0);

  return (
    <div className="mt-10 border-t border-ink/35 pt-8">
      <h2 className="text-2xl font-extrabold">Reading so far</h2>
      {week.length > 0 && (
        <p className="mt-1 text-lg text-soft">
          This week: {week.length} {week.length === 1 ? "story" : "stories"}, {weekWords} words read aloud.
        </p>
      )}
      <ul className="mt-4 grid gap-2">
        {history.slice(0, 8).map((r) => {
          const wpm = wordsPerMinute(r.wordsRead, r.readingMs);
          return (
            <li key={r.id} className="flex flex-wrap items-baseline gap-x-3 rounded-xl bg-card px-4 py-3">
              <span className="font-bold">{r.title}</span>
              <span className="text-soft">{dayLabel(r.at, now)}</span>
              <span className="ml-auto text-soft">
                {r.finished ? "Finished" : `${r.wordsRead} of ${r.wordsTotal} words`}
                {wpm ? `, ${wpm} words a minute` : ""}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
