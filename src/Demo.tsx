import { useEffect, useMemo, useRef, useState } from "react";
import { builtInStories } from "../convex/stories";
import { pageWords } from "./lib/follow";
import { StoryPage } from "./StoryPage";

// A reading, replayed: both screens side by side, so anyone can see what Read To Me does without signing in or
// opening a microphone. It plays a built-in story at a child's reading pace, stalls on one hard word, and shows what
// happens when Grandma taps it and cheers. Nothing here talks to a server; a real room is driven by the child's voice.
const story = builtInStories.find((s) => s.id === "lion-and-mouse")!;
const READER = "Sam";
const LISTENER = "Grandma";
const HARD = { page: 0, word: "swallow" };
const hardIndex = pageWords(story.pages[HARD.page]).findIndex((w) => w.key === HARD.word);

type Pop = { id: number; kind: "word" | "cheer"; text: string };

export function Demo() {
  const [page, setPage] = useState(0);
  const [read, setRead] = useState(0);
  const [done, setDone] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [pops, setPops] = useState<Pop[]>([]);
  const [phoneNote, setPhoneNote] = useState<string | null>(null);
  const [pressed, setPressed] = useState<string | null>(null);
  const [helped, setHelped] = useState(false);
  const [cheered, setCheered] = useState(-1);
  const popId = useRef(0);

  function pop(kind: Pop["kind"], text: string) {
    const id = ++popId.current;
    setPops((p) => [...p, { id, kind, text }]);
    setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 4600);
  }

  function note(text: string) {
    setPhoneNote(text);
    setTimeout(() => setPhoneNote(null), 2500);
  }

  const words = useMemo(() => pageWords(story.pages[page]), [page]);

  useEffect(() => {
    if (!playing || done) return;
    let delay: number;
    let step: () => void;
    if (page === HARD.page && read === hardIndex && !helped) {
      // The child stops at a hard word. Grandma sees where, taps it, and it pops up big on the child's screen.
      delay = 1500;
      step = () => {
        setHelped(true);
        note(`Showing "${HARD.word}" to ${READER}`);
        pop("word", HARD.word);
      };
    } else if (read < words.length) {
      delay = 230 + Math.min(words[read].key.length, 9) * 32;
      step = () => setRead((r) => r + 1);
    } else if (cheered !== page && (page === 2 || page === story.pages.length - 1)) {
      delay = 700;
      step = () => {
        setCheered(page);
        const text = page === 2 ? "Keep going!" : "Well done!";
        setPressed(text);
        setTimeout(() => setPressed(null), 600);
        note(`Sent "${text}" to ${READER}`);
        pop("cheer", `${LISTENER}: ${text}`);
      };
    } else {
      delay = 1800;
      step = () => {
        if (page < story.pages.length - 1) {
          setPage((p) => p + 1);
          setRead(0);
        } else setDone(true);
      };
    }
    const t = setTimeout(step, delay);
    return () => clearTimeout(t);
  }, [playing, done, page, read, words, helped, cheered]);

  function replay() {
    setHelped(false);
    setCheered(-1);
    setPops([]);
    setPhoneNote(null);
    setPage(0);
    setRead(0);
    setDone(false);
    setPlaying(true);
  }

  const text = story.pages[page];
  const total = story.pages.reduce((n, p) => n + pageWords(p).length, 0);

  return (
    <section className="mx-auto w-full max-w-5xl px-5 py-6 sm:py-10">
      <h1 className="text-3xl leading-tight font-extrabold sm:text-4xl">See a reading, on both screens</h1>
      <p className="mt-2 max-w-3xl text-lg text-soft">
        {READER} reads <i>{story.title}</i> aloud. Each word lights up on {READER}'s screen and, at the same moment, on{" "}
        {LISTENER}'s phone far away. When {READER} gets stuck, {LISTENER} taps the word and it pops up big. This replay
        runs on its own, with no microphone and no sign-in. In a real reading room, the child's voice moves the words.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {done ? (
          <button className="h-11 rounded-full bg-pink px-5 font-bold text-white" onClick={replay}>
            Play it again
          </button>
        ) : (
          <button
            className="h-11 rounded-full border-2 border-ink/35 bg-card px-5 font-bold"
            onClick={() => setPlaying((p) => !p)}
            aria-pressed={!playing}
          >
            {playing ? "Pause" : "Play"}
          </button>
        )}
        <a className="font-bold underline decoration-pink decoration-2" href="/">
          Make your own reading room
        </a>
        <span className="text-soft" aria-live="polite">
          Page {page + 1} of {story.pages.length}
        </span>
      </div>

      <div className="demo-screens mt-8 grid items-start gap-8 lg:grid-cols-[1fr_300px]">
        <figure className="m-0">
          <figcaption className="mb-2 font-bold">{READER}'s screen, at bedtime</figcaption>
          <div className="demo-laptop relative rounded-2xl border-2 border-line bg-card p-5 shadow-[0_3px_22px_rgba(21,52,165,0.13)] sm:p-8">
            <p className="text-xl font-extrabold">{story.title}</p>
            <p className="mb-4 text-sm text-soft">
              Page {page + 1} of {story.pages.length}
            </p>
            {done ? (
              <End total={total} />
            ) : (
              <StoryPage text={text} read={read} showNext follow={false} />
            )}
            <div className="pointer-events-none absolute inset-x-0 top-6 z-10 flex flex-col items-center gap-2 px-4" aria-live="polite">
              {pops.map((n) =>
                n.kind === "word" ? (
                  <div key={n.id} className="nudge-pop rounded-xl bg-sky px-8 py-4 text-center text-white shadow-lg">
                    <p className="text-sm font-semibold opacity-90">{LISTENER} says this word is</p>
                    <p className="font-story text-5xl font-bold">{n.text}</p>
                  </div>
                ) : (
                  <div key={n.id} className="nudge-pop rounded-full bg-sun px-6 py-3 text-xl font-extrabold shadow-lg">
                    {n.text}
                  </div>
                ),
              )}
            </div>
          </div>
        </figure>

        <figure className="m-0">
          <figcaption className="mb-2 font-bold">{LISTENER}'s phone, far away</figcaption>
          <div className="demo-phone rounded-[2rem] border-[10px] border-ink bg-card p-4 shadow-[0_3px_22px_rgba(21,52,165,0.2)]">
            <p className="font-extrabold">{story.title}</p>
            <p className="mb-3 text-xs text-soft">
              Page {page + 1} of {story.pages.length}
            </p>
            {done ? (
              <p className="font-story text-lg">The end. {READER} read the whole story.</p>
            ) : (
              <StoryPage text={text} read={read} showNext follow={false} />
            )}
            <p className="mt-3 text-xs text-soft">Tap a word to show it big on {READER}'s screen.</p>
            <div className="mt-2 flex flex-wrap gap-2" aria-hidden>
              {["Well done!", "Keep going!"].map((c) => (
                <span
                  key={c}
                  className={`rounded-full border-2 px-3 py-1 text-sm font-bold transition-transform ${
                    pressed === c ? "scale-95 border-sun bg-sun" : "border-ink/35"
                  }`}
                >
                  {c}
                </span>
              ))}
            </div>
            <p className="mt-2 min-h-5 text-sm font-semibold text-leaf" role="status">
              {phoneNote}
            </p>
          </div>
        </figure>
      </div>
    </section>
  );
}

function End({ total }: { total: number }) {
  return (
    <div className="py-4">
      <p className="font-story text-3xl">The end.</p>
      <p className="mt-3 text-lg">
        {READER} read all {total} words of {story.title}, with {LISTENER} following along.
      </p>
      <p className="mt-2 text-lg">
        A word to practise next time: <b className="font-story">{HARD.word}</b>
      </p>
    </div>
  );
}
