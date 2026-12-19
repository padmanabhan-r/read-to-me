import { FormEvent, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { FunctionReturnType } from "convex/server";
import { api } from "../convex/_generated/api";
import { errorText, getMemberKey } from "./lib/memberKey";
import { Reader } from "./Reader";
import { Listener } from "./Listener";

export type RoomData = NonNullable<FunctionReturnType<typeof api.rooms.get>>;

export function Room({ code }: { code: string }) {
  const [memberKey] = useState(() => getMemberKey(code));
  const room = useQuery(api.rooms.get, { code, memberKey });

  if (room === undefined) return <p className="mx-auto max-w-3xl px-5 py-16 text-soft">Opening the book…</p>;
  if (room === null) {
    return (
      <section className="mx-auto max-w-3xl px-5 py-16">
        <h1 className="text-3xl font-extrabold">This reading link doesn't work any more.</h1>
        <p className="mt-3 text-lg text-soft">
          Reading links last two days. <a className="underline" href="/">Open a new story</a>.
        </p>
      </section>
    );
  }
  if (!room.me) return <Join code={code} memberKey={memberKey} room={room} />;
  return room.me.role === "reader" ? (
    <Reader code={code} memberKey={memberKey} room={room} />
  ) : (
    <Listener code={code} memberKey={memberKey} room={room} />
  );
}

function Join({ code, memberKey, room }: { code: string; memberKey: string; room: RoomData }) {
  const join = useMutation(api.rooms.join);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await join({ code, memberKey, name });
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <section className="mx-auto w-full max-w-xl px-5 py-12">
      <p className="text-lg text-soft">{room.readerName} would like to read to you</p>
      <h1 className="mt-1 text-4xl leading-tight font-extrabold">{room.story.title}</h1>
      <form onSubmit={(e) => void onSubmit(e)} className="mt-8 grid gap-4">
        <label className="grid gap-2 text-lg font-bold">
          What does {room.readerName} call you?
          <input
            className="h-14 rounded-xl border-2 border-line bg-card px-4 text-xl font-normal focus:border-ink focus:outline-none"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Grandma, Nana, Dad…"
            autoComplete="off"
            required
          />
        </label>
        <button type="submit" className="h-14 rounded-2xl bg-ink text-xl font-bold text-paper">
          Listen in
        </button>
        {error && <p className="text-red-700">{error}</p>}
      </form>
    </section>
  );
}
