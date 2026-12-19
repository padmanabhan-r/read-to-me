import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { errorText } from "./lib/memberKey";
import { StoryPicture } from "./lib/pictures";
import { StoryPage } from "./StoryPage";
import type { JoinedRoom } from "./Room";

// The grandparent's screen: the same page, lighting up as the child reads.
export function Listener({
  code,
  memberKey,
  room,
  online,
}: {
  code: string;
  memberKey: string;
  room: JoinedRoom;
  online: Set<string>;
}) {
  const nudge = useMutation(api.rooms.nudge);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const story = room.story!;

  const reader = room.members.find((m) => m.role === "reader");
  const readerHere = reader ? online.has(reader.id) : false;

  async function showWord(word: string) {
    setError(null);
    try {
      await nudge({ code, memberKey, kind: "word", text: word });
      setSent(`Showing "${word}" to ${room.readerName}`);
      setTimeout(() => setSent(null), 2500);
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <section className="mx-auto w-full max-w-3xl px-5 py-6 sm:py-10">
      <h1 className="text-2xl leading-tight font-extrabold sm:text-3xl">{story.title}</h1>
      <p className="mt-1 text-soft">
        Page {room.page + 1} of {story.pages.length}
        {readerHere ? "" : `. ${room.readerName} isn't here right now.`}
      </p>

      <div className="mt-6 flow-root rounded-xl bg-card p-6 shadow-[0_3px_22px_rgba(21,52,165,0.13)] sm:p-10">
        {room.page === 0 && <StoryPicture storyId={story.id} className="mb-6 sm:float-right sm:mb-4 sm:ml-8 sm:w-72" />}
        <StoryPage
          text={story.pages[room.page]}
          read={room.word}
          showNext={readerHere}
          onWord={(w) => void showWord(w)}
        />
      </div>
      <p className="mt-3 text-soft">Tap a word to show it big on {room.readerName}'s screen.</p>
      <p className="mt-1 min-h-6 font-semibold text-leaf" role="status">
        {sent}
      </p>
      {error && <p className="text-red-700">{error}</p>}

      <Cheers code={code} memberKey={memberKey} readerName={room.readerName} />
    </section>
  );
}

export function Cheers({ code, memberKey, readerName }: { code: string; memberKey: string; readerName: string }) {
  const cheers = useQuery(api.rooms.cheers);
  const nudge = useMutation(api.rooms.nudge);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send(text: string) {
    setError(null);
    try {
      await nudge({ code, memberKey, kind: "cheer", text });
      setSent(`Sent "${text}" to ${readerName}`);
      setTimeout(() => setSent(null), 2500);
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <div className="mt-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Send a cheer">
        {(cheers ?? []).map((c) => (
          <button
            key={c}
            className="h-12 rounded-full border-2 border-ink/35 bg-card px-5 text-lg font-bold hover:border-sun"
            onClick={() => void send(c)}
          >
            {c}
          </button>
        ))}
      </div>
      <p className="mt-2 min-h-6 font-semibold text-leaf" role="status">
        {sent}
      </p>
      {error && <p className="text-red-700">{error}</p>}
    </div>
  );
}
