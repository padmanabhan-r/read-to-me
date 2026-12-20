import type { JoinedRoom, Voice } from "./Room";

// Who does what, said on the screen itself. The reader's device belongs to a grown-up and a child, so it walks
// through the grown-up's few steps and then hands over to the child. The listener's device says what they are
// watching and what they can do.
export function Guide({ room, online, voice }: { room: JoinedRoom; online: Set<string>; voice: Voice }) {
  const reader = room.readerName;
  if (room.reading?.finished) return null;

  if (room.me.role === "listener") {
    const readerHere = room.members.some((m) => m.role === "reader" && online.has(m.id));
    let text: string;
    if (!room.story) text = `Waiting for ${reader} to pick a story. The page will open here by itself.`;
    else
      text = `${reader} reads aloud on their own screen, and each word lights up here as it is said. Tap a word if ${reader} gets stuck, and send a cheer.`;
    return (
      <div className="mx-auto w-full max-w-3xl px-5 pt-4">
        <div className="rounded-xl border-2 border-ink/20 bg-glow/60 px-4 py-3">
          <p className="font-extrabold">You're listening.</p>
          <p className="mt-0.5">
            {text}
            {voice.state !== "on" && ` To hear ${reader}${readerHere ? "" : " when they're here"}, tap Talk with ${reader}.`}
          </p>
        </div>
      </div>
    );
  }

  // Once a story is open, the reading screen takes over: it tells the grown-up to start and the child when to read.
  if (room.story) return null;
  const invited = room.members.some((m) => m.role === "listener");
  const steps = [
    { who: "Grown-up", text: "Tap Invite and send the link to Grandma, or whoever is listening", done: invited },
    { who: "Grown-up", text: "Turn on talking so you can hear each other", done: voice.state === "on" },
    { who: "Together", text: "Pick a story", done: Boolean(room.story) },
  ];
  const current = steps.findIndex((s) => !s.done);

  if (current === -1) return null;

  return (
    <div className="mx-auto w-full max-w-3xl px-5 pt-4">
      <p className="text-sm font-bold text-soft">Getting started: a grown-up does these, then {reader} reads</p>
      <ol className="mt-2 grid gap-2 sm:grid-cols-3">
        {steps.map((s, i) => (
          <li
            key={s.text}
            aria-current={i === current ? "step" : undefined}
            className={`rounded-xl border-2 px-3 py-2 text-sm leading-snug ${
              i === current ? "border-pink bg-card font-semibold" : s.done ? "border-line text-soft" : "border-line bg-card/50"
            }`}
          >
            <span className="block text-xs font-extrabold tracking-wide uppercase">
              {s.done ? "Done" : `${i + 1}. ${s.who}`}
            </span>
            {s.text}
          </li>
        ))}
      </ol>
    </div>
  );
}
