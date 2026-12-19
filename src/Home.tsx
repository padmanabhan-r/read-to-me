import { FormEvent, useState } from "react";
import { useMutation } from "convex/react";
import { api } from "../convex/_generated/api";
import { errorText, newMemberKey, rememberedRooms, saveMemberKey } from "./lib/memberKey";

export function Home() {
  const create = useMutation(api.rooms.create);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rooms] = useState(rememberedRooms);

  async function open(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const key = newMemberKey();
    try {
      const code = await create({ readerName: name, memberKey: key });
      saveMemberKey(code, key);
      window.location.assign(`/r/${code}`);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto w-full max-w-3xl px-5 py-10 sm:py-16">
      <h1 className="text-4xl leading-tight font-extrabold sm:text-5xl">
        Read aloud together,
        <br />
        even from far away.
      </h1>
      <p className="mt-4 max-w-xl text-lg text-soft">
        Your child reads a story out loud. Each word lights up as they say it, on their screen and on Grandma's phone,
        wherever she is. You hear each other, she cheers them on, and you both see how the reading grows.
      </p>

      {rooms.length > 0 && (
        <div className="mt-10">
          <h2 className="text-lg font-bold">Your reading rooms</h2>
          <ul className="mt-3 flex flex-wrap gap-3">
            {rooms.map((r) => (
              <li key={r.code}>
                <a
                  href={`/r/${r.code}`}
                  className="flex h-14 items-center rounded-2xl border-2 border-ink px-5 text-lg font-bold"
                >
                  {r.role === "reader" ? `${r.readerName}'s room` : `Listen to ${r.readerName}`}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={(e) => void open(e)} className="mt-10 grid gap-4">
        <label className="grid max-w-sm gap-2 text-lg font-bold">
          {rooms.length > 0 ? "Or make a new reading room. Who's reading?" : "Who's reading?"}
          <input
            className="h-12 rounded-xl border-2 border-line bg-card px-4 text-lg font-normal focus:border-ink focus:outline-none"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="First name or a nickname"
            autoComplete="off"
            required
          />
        </label>
        <div>
          <button
            type="submit"
            disabled={busy}
            className="h-14 rounded-2xl bg-ink px-8 text-lg font-bold text-paper transition-opacity disabled:opacity-50"
          >
            {busy ? "Opening…" : "Make a reading room"}
          </button>
          {error && <p className="mt-3 text-red-700">{error}</p>}
        </div>
      </form>

      <ol className="mt-16 grid gap-6 border-t border-line pt-10 sm:grid-cols-3">
        {[
          ["Make a reading room", "Say who's reading and send Grandma the link. It stays yours for every bedtime."],
          ["Read and talk", "Each word lights up as your child says it. You hear each other the whole time."],
          ["See it grow", "After every story, a card shows the words read, the pace, and the words to practise."],
        ].map(([title, text], i) => (
          <li key={title}>
            <span className="text-sm font-bold text-soft">{i + 1}</span>
            <p className="mt-1 text-lg font-bold">{title}</p>
            <p className="mt-1 text-soft">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
