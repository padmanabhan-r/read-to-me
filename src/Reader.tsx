import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import usePresence from "@convex-dev/presence/react";
import { api } from "../convex/_generated/api";
import { follow, keyTerms, pageWords } from "./lib/follow";
import { useListening } from "./lib/useListening";
import { StoryPage } from "./StoryPage";
import type { RoomData } from "./Room";

const CONSENT_KEY = "read-to-me:grown-up-ok";

export function Reader({ code, memberKey, room }: { code: string; memberKey: string; room: RoomData }) {
  const { story } = room;
  const setPlace = useMutation(api.rooms.setPlace);
  const getToken = useAction(api.voice.token);
  const people = usePresence(api.presence, code, memberKey);

  const [page, setPage] = useState(room.page);
  const [word, setWord] = useState(room.page === page ? room.word : 0);
  const [consented, setConsented] = useState(() => localStorage.getItem(CONSENT_KEY) === "yes");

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

  const goTo = useCallback(
    (next: number) => {
      const p = Math.max(0, Math.min(story.pages.length - 1, next));
      setPage(p);
      setWord(0);
      place.current = { ...place.current, page: p, word: 0 };
      turn.current = { ...turn.current, base: 0, skip: turn.current.heard };
    },
    [story.pages.length],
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
        place.current.word = at;
        setWord(at);
      }
    },
  });

  const stopListening = listening.stop;

  // Turn the page by itself a moment after the last word is read.
  const pageDone = word >= words.length && words.length > 0;
  const finished = pageDone && page === story.pages.length - 1;
  useEffect(() => {
    if (!pageDone) return;
    if (finished) {
      stopListening();
      return;
    }
    const timer = setTimeout(() => goTo(page + 1), 1400);
    return () => clearTimeout(timer);
  }, [pageDone, finished, page, goTo, stopListening]);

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

  const others = room.members.filter((m) => m.id !== room.me?.id);
  const onlineIds = new Set((people ?? []).filter((p) => p.online).map((p) => p.userId));
  const listenersHere = others.filter((m) => onlineIds.has(m.id));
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
        <Invite code={code} names={listenersHere.map((m) => m.name)} readerName={room.readerName} />
      </div>

      <div className="relative mt-6 rounded-3xl border-2 border-line bg-card p-6 sm:p-10">
        <StoryPage text={story.pages[page]} read={word} showNext={on} />
        <Nudges code={code} memberKey={memberKey} />
      </div>

      {finished ? (
        <div className="mt-6 rounded-3xl bg-glow p-6 text-center">
          <p className="text-3xl font-extrabold">The end!</p>
          <p className="mt-1 text-lg">
            Well read, {room.readerName}.{listenersHere.length > 0 && ` ${listenersHere[0].name} heard every word.`}
          </p>
          <button
            className="mt-4 h-12 rounded-2xl bg-ink px-6 text-lg font-bold text-paper"
            onClick={() => goTo(0)}
          >
            Read it again
          </button>
        </div>
      ) : !consented ? (
        <div className="mt-6 rounded-3xl border-2 border-ink p-6">
          <p className="text-xl font-extrabold">For a grown-up, before we listen</p>
          <p className="mt-2 text-soft">
            To follow along, Read To Me sends {room.readerName}'s voice to AssemblyAI, a speech-to-text service, while
            the microphone is on. Read To Me itself keeps no recordings and no words: only the place in the story is
            shared with the people you invite. The microphone turns off after a minute of quiet.
          </p>
          <button
            className="mt-4 h-14 rounded-2xl bg-ink px-6 text-lg font-bold text-paper"
            onClick={() => {
              localStorage.setItem(CONSENT_KEY, "yes");
              setConsented(true);
              void listening.start();
            }}
          >
            I'm a grown-up. Start listening
          </button>
        </div>
      ) : (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            className={`flex h-16 items-center gap-3 rounded-2xl px-6 text-xl font-bold ${
              on ? "bg-leaf text-white" : "bg-ink text-paper"
            }`}
            onClick={() => (on || listening.state === "starting" ? listening.stop() : void listening.start())}
            aria-pressed={on}
          >
            <span className={`h-3 w-3 rounded-full ${on ? "animate-pulse bg-white" : "bg-sun"}`} aria-hidden />
            {listening.state === "starting" ? "Getting ready…" : on ? "Listening. Tap to stop" : "Start reading"}
          </button>
          <div className="ml-auto flex gap-2">
            <button
              className="h-12 rounded-xl border-2 border-line px-4 font-bold disabled:opacity-40"
              onClick={() => goTo(page - 1)}
              disabled={page === 0}
            >
              Back
            </button>
            <button
              className="h-12 rounded-xl border-2 border-line px-4 font-bold disabled:opacity-40"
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

function Invite({ code, names, readerName }: { code: string; names: string[]; readerName: string }) {
  const [copied, setCopied] = useState(false);
  const link = `${window.location.origin}/r/${code}`;

  async function share() {
    const text = `${readerName} would like to read to you`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Read To Me", text, url: link });
        return;
      } catch {
        // Closed the share sheet: fall back to copying.
      }
    }
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  return (
    <div className="flex items-center gap-3">
      {names.length > 0 && (
        <p className="flex items-center gap-2 font-semibold" role="status">
          <span className="h-2.5 w-2.5 rounded-full bg-leaf" aria-hidden />
          {names.join(" and ")} {names.length > 1 ? "are" : "is"} listening
        </p>
      )}
      <button className="h-11 rounded-xl border-2 border-line bg-card px-4 font-bold" onClick={() => void share()}>
        {copied ? "Link copied" : names.length > 0 ? "Invite" : "Invite someone to listen"}
      </button>
    </div>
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
          <div key={n.id} className="nudge-pop rounded-3xl bg-sky px-8 py-4 text-center text-white shadow-lg">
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
