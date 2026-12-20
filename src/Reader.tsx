import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { follow, keyTerms, pageWords } from "./lib/follow";
import { bareWord } from "./lib/progress";
import { useListening } from "./lib/useListening";
import { StoryPicture } from "./lib/pictures";
import { StoryPage } from "./StoryPage";
import { GrownUpConsent } from "./Consent";
import { useConsent } from "./lib/consent";
import type { JoinedRoom } from "./Room";

// A pause this long before a word, mid-sentence, marks it as one to practise.
const TRICKY_PAUSE_MS = 3500;

export function Reader({ code, memberKey, room }: { code: string; memberKey: string; room: JoinedRoom }) {
  const story = room.story!;
  const setPlace = useMutation(api.rooms.setPlace);
  const sendProgress = useMutation(api.rooms.progress);
  const closeBook = useMutation(api.rooms.closeBook);
  const getToken = useAction(api.voice.token);

  const [page, setPage] = useState(room.page);
  const [word, setWord] = useState(room.word);
  const [consented, consent] = useConsent();

  const words = useMemo(() => pageWords(story.pages[page]), [story.pages, page]);
  const terms = useMemo(() => keyTerms(story.pages), [story.pages]);

  // Where the reader is, kept in refs too so the speech callback always sees
  // the latest values.
  const place = useRef({ page, word, words });
  useLayoutEffect(() => {
    place.current = { page, word, words };
  }, [page, word, words]);
  // For the speech turn in progress: where it started on this page, and how
  // many of its words belonged to the previous page.
  const turn = useRef({ order: -1, base: 0, skip: 0, heard: 0 });

  // How the reading is going, for the progress card: the furthest word reached
  // on each page, time spent listening, and words the reader paused on.
  const stats = useRef({
    reached: new Map<number, number>(),
    msBefore: 0,
    since: null as number | null,
    lastWordAt: 0,
    tricky: [] as string[],
  });
  const report = useCallback(
    (finished: boolean) => {
      const s = stats.current;
      const wordsRead = [...s.reached.values()].reduce((n, w) => n + w, 0);
      const readingMs = s.msBefore + (s.since ? Date.now() - s.since : 0);
      void sendProgress({ code, memberKey, wordsRead, readingMs, tricky: s.tricky, finished }).catch(() => {});
    },
    [code, memberKey, sendProgress],
  );

  const goTo = useCallback(
    (next: number) => {
      const p = Math.max(0, Math.min(story.pages.length - 1, next));
      setPage(p);
      setWord(0);
      place.current = { ...place.current, page: p, word: 0 };
      turn.current = { ...turn.current, base: 0, skip: turn.current.heard };
      stats.current.lastWordAt = Date.now();
      report(false);
    },
    [story.pages.length, report],
  );

  const listening = useListening({
    getToken: () => getToken({ code, memberKey }),
    keyTerms: terms,
    onTurn: ({ order, words: heard }) => {
      const t = turn.current;
      if (order !== t.order) {
        t.order = order;
        t.base = place.current.word;
        t.skip = 0;
      }
      t.heard = heard.length;
      const at = follow(place.current.words, t.base, heard.slice(t.skip));
      if (at > place.current.word) {
        const s = stats.current;
        const now = Date.now();
        const { words: ws, word: from, page: p } = place.current;
        const before = ws[from - 1]?.text ?? "";
        const stuckOn = bareWord(ws[from]?.text ?? "");
        // A long pause mid-sentence before a longer word: one to practise. The
        // first word of a page is skipped: the page turn makes its own pause.
        if (s.since && from > 0 && now - s.lastWordAt > TRICKY_PAUSE_MS && !/[.!?:;"”]$/.test(before) && stuckOn.length >= 4) {
          if (!s.tricky.includes(stuckOn) && s.tricky.length < 8) s.tricky.push(stuckOn);
        }
        s.lastWordAt = now;
        s.reached.set(p, Math.max(s.reached.get(p) ?? 0, at));
        place.current.word = at;
        setWord(at);
      }
    },
  });

  const stopListening = listening.stop;

  // Count only the time the microphone is actually listening.
  useEffect(() => {
    const s = stats.current;
    if (listening.state === "listening") {
      s.since = Date.now();
      s.lastWordAt = s.since;
      return;
    }
    if (s.since) {
      s.msBefore += Date.now() - s.since;
      s.since = null;
      report(false);
    }
  }, [listening.state, report]);

  // Turn the page by itself a moment after the last word is read.
  const pageDone = word >= words.length && words.length > 0;
  const finished = pageDone && page === story.pages.length - 1;
  useEffect(() => {
    if (!pageDone) return;
    if (finished) {
      stopListening();
      // Give the last word a moment to light up everywhere, then show the card.
      const timer = setTimeout(() => report(true), 1200);
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => goTo(page + 1), 1400);
    return () => clearTimeout(timer);
  }, [pageDone, finished, page, goTo, stopListening, report]);

  // Share the place with everyone listening in, a few times a second at most.
  const sent = useRef({ page: room.page, word: room.word });
  useEffect(() => {
    if (sent.current.page === page && sent.current.word === word) return;
    const timer = setTimeout(() => {
      sent.current = { page, word };
      void setPlace({ code, memberKey, page, word }).catch(() => {});
    }, 120);
    return () => clearTimeout(timer);
  }, [page, word, code, memberKey, setPlace]);

  const on = listening.state === "listening";

  return (
    <section className="mx-auto w-full max-w-3xl px-5 py-6 sm:py-10">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl leading-tight font-extrabold sm:text-3xl">{story.title}</h1>
          <p className="mt-1 text-soft">
            Page {page + 1} of {story.pages.length}
          </p>
        </div>
        <button
          className="h-11 rounded-xl border-2 border-ink/35 px-4 font-bold"
          onClick={() => {
            listening.stop();
            report(false);
            void closeBook({ code, memberKey });
          }}
        >
          Close the book
        </button>
      </div>

      {!finished && consented && (
        <p
          className={`mt-4 rounded-xl px-4 py-3 text-lg font-extrabold ${on ? "bg-glow/70" : "border-2 border-pink bg-card"}`}
          role="status"
        >
          {on
            ? `Your turn, ${room.readerName}! Read the words out loud. Each one lights up as you say it.`
            : `Grown-up: tap Start reading below, then let ${room.readerName} read.`}
        </p>
      )}
      <div className="relative mt-6 flow-root rounded-xl bg-card p-6 shadow-[0_3px_22px_rgba(21,52,165,0.13)] sm:p-10">
        {page === 0 && <StoryPicture storyId={story.id} className="mb-6 sm:float-right sm:mb-4 sm:ml-8 sm:w-72" />}
        <StoryPage text={story.pages[page]} read={word} showNext={on} />
        <Nudges code={code} memberKey={memberKey} />
      </div>

      {finished ? (
        <p className="mt-6 rounded-xl bg-glow p-6 text-center text-3xl font-extrabold">The end!</p>
      ) : !consented ? (
        <div className="mt-6">
          <GrownUpConsent
            readerName={room.readerName}
            action="Start listening"
            onAgree={() => {
              consent();
              void listening.start();
            }}
          />
        </div>
      ) : (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            className={`flex h-16 items-center gap-3 rounded-xl px-6 text-xl font-bold ${
              on ? "bg-leaf text-white" : "bg-pink text-white"
            }`}
            onClick={() => (on || listening.state === "starting" ? listening.stop() : void listening.start())}
            aria-pressed={on}
          >
            <span className={`h-3 w-3 rounded-full ${on ? "animate-pulse bg-white" : "bg-sun"}`} aria-hidden />
            {listening.state === "starting" ? "Getting ready…" : on ? "Listening. Tap to stop" : "Start reading"}
          </button>
          <div className="ml-auto flex gap-2">
            <button
              className="h-12 rounded-xl border-2 border-ink/35 px-4 font-bold disabled:opacity-40"
              onClick={() => goTo(page - 1)}
              disabled={page === 0}
            >
              Back
            </button>
            <button
              className="h-12 rounded-xl border-2 border-ink/35 px-4 font-bold disabled:opacity-40"
              onClick={() => goTo(page + 1)}
              disabled={page === story.pages.length - 1}
            >
              Next page
            </button>
          </div>
        </div>
      )}
      {listening.error && <p className="mt-3 text-lg text-red-700">{listening.error}</p>}
    </section>
  );
}

// Cheers and help words from the people listening, popping up over the page.
function Nudges({ code, memberKey }: { code: string; memberKey: string }) {
  const nudges = useQuery(api.rooms.recentNudges, { code, memberKey });
  const seen = useRef<Set<string> | null>(null);
  const [showing, setShowing] = useState<{ id: string; from: string; kind: string; text: string }[]>([]);

  useEffect(() => {
    if (!nudges) return;
    if (seen.current === null) {
      // Anything sent before this page opened has already been seen.
      seen.current = new Set(nudges.map((n) => n.id));
      return;
    }
    const fresh = nudges.filter((n) => !seen.current!.has(n.id));
    if (fresh.length === 0) return;
    fresh.forEach((n) => seen.current!.add(n.id));
    setShowing((s) => [...s, ...fresh.reverse()]);
    for (const n of fresh) setTimeout(() => setShowing((s) => s.filter((x) => x.id !== n.id)), 4600);
  }, [nudges]);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-16 z-20 flex flex-col items-center gap-2 px-4" aria-live="polite">
      {showing.map((n) =>
        n.kind === "word" ? (
          <div key={n.id} className="nudge-pop rounded-xl bg-sky px-8 py-4 text-center text-white shadow-lg">
            <p className="text-sm font-semibold opacity-90">{n.from} says this word is</p>
            <p className="font-story text-5xl font-bold">{n.text}</p>
          </div>
        ) : (
          <div key={n.id} className="nudge-pop rounded-full bg-sun px-6 py-3 text-xl font-extrabold shadow-lg">
            {n.from}: {n.text}
          </div>
        ),
      )}
    </div>
  );
}
