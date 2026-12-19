import { FormEvent, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { errorText, newMemberKey, saveMemberKey } from "./lib/memberKey";

export function Home() {
  const stories = useQuery(api.rooms.stories);
  const create = useMutation(api.rooms.create);
  const [storyId, setStoryId] = useState("hare-and-tortoise");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function open(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const key = newMemberKey();
    try {
      const code = await create({ storyId, readerName: name, memberKey: key });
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
        Your child reads a story out loud. Each word lights up as they say it, on their screen and on Grandma's,
        wherever she is.
      </p>

      <form onSubmit={(e) => void open(e)} className="mt-10 grid gap-8">
        <fieldset>
          <legend className="text-lg font-bold">Pick a story</legend>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {(stories ?? []).map((s) => (
              <label
                key={s.id}
                className="cursor-pointer rounded-2xl border-2 border-line bg-card p-4 transition-colors has-[:checked]:border-ink has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-sky"
              >
                <input
                  type="radio"
                  name="story"
                  className="sr-only"
                  checked={storyId === s.id}
                  onChange={() => setStoryId(s.id)}
                />
                <span className="block text-lg leading-snug font-bold">{s.title}</span>
                <span className="mt-1 block text-sm text-soft">{s.author}</span>
                <span className="mt-2 block text-sm text-soft">{s.pages} pages</span>
              </label>
            ))}
          </div>
        </fieldset>

        <label className="grid max-w-sm gap-2 text-lg font-bold">
          Who's reading today?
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
            disabled={busy || !stories}
            className="h-14 rounded-2xl bg-ink px-8 text-lg font-bold text-paper transition-opacity disabled:opacity-50"
          >
            {busy ? "Opening the book…" : "Open the book"}
          </button>
          {error && <p className="mt-3 text-red-700">{error}</p>}
        </div>
      </form>

      <ol className="mt-16 grid gap-6 border-t border-line pt-10 sm:grid-cols-3">
        {[
          ["Open a story", "Pick one and say who's reading. You get a link to send to Grandma."],
          ["Read out loud", "A grown-up taps start. Each word lights up as your child says it."],
          ["Grandma follows along", "She sees the same page live, cheers at the end, and can show a tricky word big."],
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
