import { FormEvent, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { FunctionReturnType } from "convex/server";
import usePresence from "@convex-dev/presence/react";
import { api } from "../convex/_generated/api";
import { errorText, getMemberKey, rememberRoom } from "./lib/memberKey";
import { useVoice } from "./lib/useVoice";
import { Reader } from "./Reader";
import { Listener } from "./Listener";
import { Shelf } from "./Shelf";
import { ProgressCard } from "./ProgressCard";
import { GrownUpConsent } from "./Consent";
import { useConsent } from "./lib/consent";
import { HoldToTalk, VideoTiles } from "./Call";
import { Guide } from "./Guide";

export type RoomData = NonNullable<FunctionReturnType<typeof api.rooms.get>>;
export type JoinedRoom = RoomData & { me: NonNullable<RoomData["me"]> };
export type Voice = ReturnType<typeof useVoice>;

export function Room({ code }: { code: string }) {
  const [memberKey] = useState(() => getMemberKey(code));
  const room = useQuery(api.rooms.get, { code, memberKey });

  if (room === undefined) return <p className="mx-auto max-w-3xl px-5 py-16 text-soft">Opening the reading room…</p>;
  if (room === null) {
    return (
      <section className="mx-auto max-w-3xl px-5 py-16">
        <h1 className="text-3xl font-extrabold">This reading room's link doesn't work.</h1>
        <p className="mt-3 text-lg text-soft">
          Check the link, or <a className="underline" href="/">make a new reading room</a>.
        </p>
      </section>
    );
  }
  if (!room.me) return <Join code={code} memberKey={memberKey} readerName={room.readerName} isOwner={room.isOwner} />;
  return <InRoom code={code} memberKey={memberKey} room={room} />;
}

function InRoom({ code, memberKey, room }: { code: string; memberKey: string; room: JoinedRoom }) {
  const people = usePresence(api.presence, code, memberKey);
  const online = useMemo(() => new Set((people ?? []).filter((p) => p.online).map((p) => p.userId)), [people]);
  const voice = useVoice({ code, memberKey, me: room.me, members: room.members, online });

  useEffect(() => {
    rememberRoom({ code, readerName: room.readerName, role: room.me.role });
  }, [code, room.readerName, room.me.role]);

  const isReader = room.me.role === "reader";
  let view;
  if (!room.story) view = <Shelf code={code} memberKey={memberKey} room={room} />;
  else if (room.reading?.finished) view = <ProgressCard code={code} memberKey={memberKey} room={room} />;
  else if (isReader) view = <Reader code={code} memberKey={memberKey} room={room} />;
  else view = <Listener code={code} memberKey={memberKey} room={room} online={online} />;

  return (
    <>
      <RoomBar code={code} room={room} online={online} presenceLoaded={people !== undefined} voice={voice} />
      <Guide room={room} online={online} voice={voice} />
      <div className={voice.holdToTalk && voice.state === "on" ? "pb-28" : ""}>{view}</div>
      <VideoTiles voice={voice} names={Object.fromEntries(room.members.map((m) => [m.id, m.name]))} />
      {voice.holdToTalk && voice.state === "on" && <HoldToTalk voice={voice} readerName={room.readerName} />}
    </>
  );
}

// Who's here, the live voice, and the invite link: the same on every screen.
function RoomBar({
  code,
  room,
  online,
  presenceLoaded,
  voice,
}: {
  code: string;
  room: JoinedRoom;
  online: Set<string>;
  presenceLoaded: boolean;
  voice: Voice;
}) {
  const isReader = room.me.role === "reader";
  const others = room.members.filter((m) => m.id !== room.me.id);
  const here = others.filter((m) => online.has(m.id));
  const partners = isReader ? here.filter((m) => m.role === "listener") : here.filter((m) => m.role === "reader");
  const partnerNames = partners.map((m) => m.name).join(" and ");
  const talkingWith = others.filter((m) => voice.connected.includes(m.id)).map((m) => m.name);
  const [consented, consent] = useConsent();
  const [asking, setAsking] = useState(false);

  const talkingNow = others.filter((m) => voice.talking.includes(m.id)).map((m) => m.name);
  let voiceStatus = "";
  if (voice.state === "on") {
    if (talkingNow.length > 0) voiceStatus = `${talkingNow.join(" and ")} ${talkingNow.length > 1 ? "are" : "is"} talking…`;
    else if (talkingWith.length > 0 && voice.holdToTalk)
      voiceStatus = `Connected to ${talkingWith.join(" and ")}. Hold the pink button to talk; ${room.readerName} hears you only while you hold it.`;
    else if (talkingWith.length > 0) voiceStatus = `Talking with ${talkingWith.join(" and ")}`;
    else if (partners.length === 0) voiceStatus = isReader ? "Your voice is on. Waiting for someone to join." : `Your voice is on. Waiting for ${room.readerName}.`;
    else if (partners.some((m) => m.voice)) voiceStatus = "Connecting…";
    else voiceStatus = `Your voice is on. Waiting for ${partnerNames} to turn theirs on.`;
  }

  function turnOn() {
    if (isReader && !consented) {
      setAsking(true);
      return;
    }
    void voice.start();
  }

  return (
    <div className="border-b border-ink/35 bg-card/60">
      <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
        <p className="font-bold">
          {isReader ? `${room.readerName}'s screen: reading` : `${room.me.name}'s screen: listening to ${room.readerName}`}
        </p>
        {presenceLoaded && (
          <p className="flex items-center gap-2 text-soft" role="status">
            <span className={`h-2.5 w-2.5 rounded-full ${here.length ? "bg-leaf" : "bg-line"}`} aria-hidden />
            {here.length ? `${here.map((m) => m.name).join(", ")} ${here.length > 1 ? "are" : "is"} here` : "Nobody else here yet"}
          </p>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {voice.state === "on" ? (
            <>
              <button
                className="h-11 rounded-xl border-2 border-ink px-4 font-bold disabled:opacity-50"
                onClick={() => (voice.cam === "on" ? voice.cameraOff() : void voice.cameraOn())}
                disabled={voice.cam === "starting"}
                aria-pressed={voice.cam === "on"}
              >
                {voice.cam === "starting" ? "Turning on…" : voice.cam === "on" ? "Camera off" : "Camera on"}
              </button>
              <button className="h-11 rounded-xl bg-leaf px-4 font-bold text-white" onClick={voice.stop} aria-pressed>
                {voice.holdToTalk ? "Leave the call" : "Stop talking"}
              </button>
            </>
          ) : (
            <button
              className="h-11 rounded-xl border-2 border-ink px-4 font-bold disabled:opacity-50"
              onClick={turnOn}
              disabled={voice.state === "starting"}
            >
              {voice.state === "starting" ? "Turning on…" : partnerNames ? `Talk with ${partnerNames}` : "Turn on talking"}
            </button>
          )}
          {isReader && <Invite code={code} readerName={room.readerName} />}
        </div>
      </div>
      {(voiceStatus || voice.error) && (
        <p className={`mx-auto max-w-3xl px-5 pb-3 font-semibold ${voice.error ? "text-red-700" : "text-leaf"}`} role="status">
          {voice.error ?? voiceStatus}
        </p>
      )}
      {asking && (
        <div className="mx-auto max-w-3xl px-5 pb-4">
          <GrownUpConsent
            readerName={room.readerName}
            action="Turn on talking"
            onAgree={() => {
              consent();
              setAsking(false);
              void voice.start();
            }}
          />
        </div>
      )}
    </div>
  );
}

function Invite({ code, readerName }: { code: string; readerName: string }) {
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
    <button className="h-11 rounded-xl border-2 border-ink/35 bg-card px-4 font-bold" onClick={() => void share()}>
      {copied ? "Link copied" : "Invite"}
    </button>
  );
}

function Join({
  code,
  memberKey,
  readerName,
  isOwner,
}: {
  code: string;
  memberKey: string;
  readerName: string;
  isOwner: boolean;
}) {
  const join = useMutation(api.rooms.join);
  const readHere = useMutation(api.rooms.readOnThisDevice);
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

  if (isOwner) {
    return (
      <section className="mx-auto w-full max-w-xl px-5 py-12">
        <h1 className="text-4xl leading-tight font-extrabold">{readerName}'s reading room</h1>
        <p className="mt-3 text-lg text-soft">
          You made this room. This is the screen {readerName} reads aloud on, with you beside them. The person listening
          opens the link you send them on their own phone.
        </p>
        <button
          className="mt-8 h-14 w-full rounded-xl bg-pink text-xl font-bold text-white"
          onClick={() => void readHere({ code, memberKey }).catch((err: unknown) => setError(errorText(err)))}
        >
          {readerName} reads here
        </button>
        {error && <p className="mt-3 text-red-700">{error}</p>}
      </section>
    );
  }

  return (
    <section className="mx-auto w-full max-w-xl px-5 py-12">
      <p className="text-lg text-soft">You're invited to listen</p>
      <h1 className="mt-1 text-4xl leading-tight font-extrabold">{readerName} wants to read to you</h1>
      <p className="mt-3 text-lg text-soft">
        {readerName} reads aloud on their own screen. On this one, every word lights up as it is said, and you can
        help with a hard word or cheer them on. No account needed.
      </p>
      <form onSubmit={(e) => void onSubmit(e)} className="mt-8 grid gap-4">
        <label className="grid gap-2 text-lg font-bold">
          What does {readerName} call you?
          <input
            className="h-14 rounded-xl border-2 border-ink/35 bg-card px-4 text-xl font-normal focus:border-ink focus:outline-none"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Grandma, Nana, Dad…"
            autoComplete="off"
            required
          />
        </label>
        <button type="submit" className="h-14 rounded-xl bg-pink text-xl font-bold text-white">
          Come in
        </button>
        {error && <p className="text-red-700">{error}</p>}
      </form>
    </section>
  );
}
