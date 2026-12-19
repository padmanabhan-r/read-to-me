import { FormEvent, useEffect, useRef, useState, Fragment } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { errorText, newMemberKey, rememberedRooms, saveMemberKey } from "./lib/memberKey";
import { useGrownUp } from "./lib/grownUp";
import { Wordmark } from "./Wordmark";
import samPicture from "./assets/book/sam.webp";
import grandmaPicture from "./assets/book/grandma.webp";
import gutter from "./assets/book/fold.webp";
import iconRoom from "./assets/book/step-room.webp";
import iconLink from "./assets/book/step-link.webp";
import iconTogether from "./assets/book/step-together.webp";

// A name typed before signing in waits here until the grown-up is back.
const PENDING = "read-to-me:pending-reader";

const STORY = ["The", "lion", "woke", "up", "and", "caught", "the", "little", "mouse."];
const REST = 5;

// The page shows what the product does: the same word lights up on both pages, one word at a time, as if
// someone were reading aloud. It rests on "caught" for anyone who prefers less motion.
function useReadAlong() {
  const [now, setNow] = useState(REST);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let i = REST;
    let timer = 0;
    const tick = () => {
      i = (i + 1) % (STORY.length + 3);
      setNow(i < STORY.length ? i : -1);
      // A breath at the end of the line, a beat longer on the longer words.
      const next = i >= STORY.length ? 700 : 380 + STORY[i].length * 45;
      timer = window.setTimeout(tick, next);
    };
    timer = window.setTimeout(tick, 2200);
    return () => window.clearTimeout(timer);
  }, []);
  return now;
}

// The same line, with the word being read in pink. `screen` is the small copy on a drawn device.
function StoryLine({ now, className }: { now: number; className: string }) {
  return (
    <p className={className} aria-hidden="true">
      {STORY.map((w, i) => (
        // Each word keeps room for both its plain and its bold, lit form, so lighting a word never moves the others.
        <Fragment key={i}>
          <span className={`w${i === now ? " now" : i < now || now === -1 ? " read" : ""}`}>
            <span className="w-text">{w}</span>
            <span className="w-room">{w}</span>
            <span className="w-room w-room-plain">{w}</span>
          </span>{" "}
        </Fragment>
      ))}
    </p>
  );
}

const STEPS = [
  { num: 1, icon: iconRoom, title: "Make a room", text: "Create a private reading room for your family." },
  { num: 2, icon: iconLink, title: "Send Grandma the link", text: "Copy it and send it the way you always talk." },
  { num: 3, icon: iconTogether, title: "Read together", text: "Each word lights up as they say it, together, wherever they are." },
];
// Where each part of a step sits, in % of the how-it-works band.
const STEP_AT = [
  { num: 21.48, icon: [24.07, 7.9, 6.64, 75.6], text: [32.18, 8.06], divider: null },
  { num: 42.82, icon: [45.17, 17.3, 7.28, 65.6], text: [53.76, 10.4], divider: 41.61 },
  { num: 66.8, icon: [70.07, 6.3, 14.21, 86.6], text: [84.77, 9.52], divider: 65.39 },
];

export function Home() {
  const create = useMutation(api.rooms.create);
  const grownUp = useGrownUp();
  const [name, setName] = useState(() => sessionStorage.getItem(PENDING) ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mine = useQuery(api.rooms.mine, grownUp.signedIn ? {} : "skip");
  const [remembered] = useState(rememberedRooms);
  const rooms = [
    ...(mine ?? []).map((r) => ({ code: r.code, readerName: r.readerName, role: "reader" as const })),
    ...remembered.filter((r) => r.role === "listener" && !(mine ?? []).some((m) => m.code === r.code)),
  ];
  const reader = name.trim() || "Sam";
  const now = useReadAlong();

  async function makeRoom(readerName: string) {
    setBusy(true);
    setError(null);
    const key = newMemberKey();
    try {
      const code = await create({ readerName, memberKey: key });
      sessionStorage.removeItem(PENDING);
      saveMemberKey(code, key);
      window.location.assign(`/r/${code}`);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const readerName = name.trim();
    if (!grownUp.signedIn) {
      // Sign in first; the room is made the moment the grown-up comes back.
      sessionStorage.setItem(PENDING, readerName);
      grownUp.signIn();
      return;
    }
    void makeRoom(readerName);
  }

  // Back from signing in with a name waiting: make the room straight away, once.
  const resumed = useRef(false);
  useEffect(() => {
    const waiting = sessionStorage.getItem(PENDING);
    if (grownUp.signedIn && waiting && !resumed.current) {
      resumed.current = true;
      void makeRoom(waiting);
    }
    // makeRoom only reads stable values
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grownUp.signedIn]);

  return (
    <main className="book-wrap">
      <div className="book">
        <img className="at-gutter" src={gutter} alt="" />
        <Wordmark className="at-wordmark" />
        {!grownUp.loading &&
          (grownUp.signedIn ? (
            <button className="at-signin" onClick={() => void grownUp.signOut()}>
              Sign out
            </button>
          ) : (
            <button className="at-signin" onClick={grownUp.signIn}>
              Grown-ups: sign in
            </button>
          ))}

        <h1 className="at-headline">Grandma can hear {reader} read tonight.</h1>
        <p className="at-subline">
          Each word lights up as your child says it,{" "}
          <br />
          on your screen and on Grandma's phone, wherever she is.
        </p>

        <figure className="page page-left">
          <StoryLine now={now} className="story-line at-story-left" />
          <img className="at-sam" src={samPicture} alt={`${reader} reads the story aloud to a tablet at bedtime.`} />
          <StoryLine now={now} className="screen at-tablet" />
        </figure>
        <figure className="page page-right">
          <StoryLine now={now} className="story-line at-story-right" />
          <img
            className="at-grandma"
            src={grandmaPicture}
            alt="Far away, in the morning, Grandma follows the same page on her phone."
          />
          <StoryLine now={now} className="screen at-phone" />
        </figure>

        <form className="at-form" onSubmit={submit}>
          <label className="at-label" htmlFor="reader-name">
            Who's reading?
          </label>
          <input
            id="reader-name"
            className="at-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Sam"
            autoComplete="off"
            maxLength={40}
            required
          />
          <button type="submit" className="at-button" disabled={busy || grownUp.loading}>
            {busy ? "Opening the book…" : "Make a reading room"}
          </button>
          {error ? (
            <p className="at-error" role="alert">
              {error}
            </p>
          ) : (
            <p className="at-note">Grown-ups sign in once. Grandma just opens the link.</p>
          )}
        </form>

        <hr className="at-rule" />

        <section className="at-how how" aria-labelledby="how-heading">
          <h2 id="how-heading">How it works</h2>
          <ol>
            {STEPS.map((s, i) => {
              const at = STEP_AT[i];
              return (
                <li
                  key={s.num}
                  className="step"
                  style={
                    {
                      "--div": at.divider === null ? "-10%" : `${at.divider}%`,
                      "--num": `${at.num}%`,
                      "--ix": `${at.icon[0]}%`,
                      "--iy": `${at.icon[1]}%`,
                      "--iw": `${at.icon[2]}%`,
                      "--ih": `${at.icon[3]}%`,
                      "--tx": `${at.text[0]}%`,
                      "--tw": `${at.text[1]}%`,
                    } as React.CSSProperties
                  }
                >
                  {at.divider !== null && <span className="divider" />}
                  <span className="num" aria-hidden="true">
                    {s.num}
                  </span>
                  <img className="icon" src={s.icon} alt="" />
                  <span className="words">
                    <span className="step-title">{s.title}</span>
                    <span className="step-text">{s.text}</span>
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      </div>

      {rooms.length > 0 && (
        <section className="mx-auto w-full max-w-5xl px-5 py-12">
          <h2 className="text-3xl font-bold">Your reading rooms</h2>
          <ul className="mt-4 flex flex-wrap gap-3">
            {rooms.map((r) => (
              <li key={r.code}>
                <a
                  href={`/r/${r.code}`}
                  className="flex h-14 items-center rounded-xl border-2 border-ink bg-card px-6 text-xl font-semibold"
                >
                  {r.role === "reader" ? `${r.readerName}'s room` : `Listen to ${r.readerName}`}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
