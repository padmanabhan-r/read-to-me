import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, MutationCtx, query, QueryCtx } from "./_generated/server";
import { Doc } from "./_generated/dataModel";
import { builtInStories } from "./stories";
import { limits } from "./limits";
import { pageWords } from "../src/lib/follow";

const CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const MAX_MEMBERS = 7; // the reader and up to six listeners

function newCode() {
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

export function clean(text: string, max: number, what: string) {
  const trimmed = text.trim().replace(/\s+/g, " ");
  if (!trimmed) throw new ConvexError(`${what} can't be empty`);
  if (trimmed.length > max) throw new ConvexError(`${what} is too long`);
  return trimmed;
}

export async function roomByCode(ctx: QueryCtx, code: string) {
  const room = await ctx.db
    .query("rooms")
    .withIndex("by_code", (q) => q.eq("code", code))
    .unique();
  if (!room) throw new ConvexError("This reading room's link doesn't work any more");
  return room;
}

export async function memberOf(ctx: QueryCtx, room: Doc<"rooms">, key: string) {
  const member = await ctx.db
    .query("members")
    .withIndex("by_room_and_key", (q) => q.eq("roomId", room._id).eq("key", key))
    .unique();
  if (!member) throw new ConvexError("Join the reading room first");
  return member;
}

async function readerOf(ctx: QueryCtx, code: string, memberKey: string) {
  const room = await roomByCode(ctx, code);
  const me = await memberOf(ctx, room, memberKey);
  if (me.role !== "reader") throw new ConvexError("Only the reader can do that");
  return { room, me };
}

export async function findStory(ctx: QueryCtx, storyId: string) {
  const builtIn = builtInStories.find((s) => s.id === storyId);
  if (builtIn) return builtIn;
  const id = ctx.db.normalizeId("stories", storyId);
  const stored = id ? await ctx.db.get("stories", id) : null;
  if (!stored) return null;
  return { id: stored._id as string, title: stored.title, author: "", source: stored.source, pages: stored.pages };
}

async function touch(ctx: MutationCtx, room: Doc<"rooms">) {
  // Activity keeps a room from being cleared; one write a minute is plenty.
  if (Date.now() - (room.lastActive ?? 0) > 60_000) await ctx.db.patch("rooms", room._id, { lastActive: Date.now() });
}

// The signed-in grown-up, or nobody.
async function grownUp(ctx: QueryCtx) {
  const identity = await ctx.auth.getUserIdentity();
  return identity?.subject ?? null;
}

async function makeRoom(ctx: MutationCtx, ownerId: string, args: { readerName: string; memberKey: string }) {
  const readerName = clean(args.readerName, 40, "The reader's name");
  const code = newCode();
  const roomId = await ctx.db.insert("rooms", { code, ownerId, readerName, page: 0, word: 0, lastActive: Date.now() });
  await ctx.db.insert("members", { roomId, key: args.memberKey, name: readerName, role: "reader" });
  return code;
}

// Only a signed-in grown-up makes a reading room; the child reads on the
// device they make it on, and anyone they send the link to listens.
export const create = mutation({
  args: { readerName: v.string(), memberKey: v.string() },
  handler: async (ctx, args) => {
    const ownerId = await grownUp(ctx);
    if (!ownerId) throw new ConvexError("Sign in to make a reading room");
    const mine = await ctx.db
      .query("rooms")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", ownerId))
      .take(20);
    if (mine.length >= 20) throw new ConvexError("That's a lot of reading rooms. Use one you already have.");
    const allowed = await limits.limit(ctx, "roomsGlobal");
    if (!allowed.ok) throw new ConvexError("Lots of reading rooms are opening right now. Try again in a few minutes.");
    return await makeRoom(ctx, ownerId, args);
  },
});

// For automated checks on a development deployment only: run from the
// command line, never from a browser.
export const createForTest = internalMutation({
  args: { readerName: v.string(), memberKey: v.string() },
  handler: async (ctx, args) => await makeRoom(ctx, "test-grown-up", args),
});

// The signed-in grown-up's reading rooms, on any device.
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const ownerId = await grownUp(ctx);
    if (!ownerId) return [];
    const rooms = await ctx.db
      .query("rooms")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", ownerId))
      .take(20);
    return rooms
      .sort((a, b) => (b.lastActive ?? 0) - (a.lastActive ?? 0))
      .map((r) => ({ code: r.code, readerName: r.readerName, lastActive: r.lastActive ?? 0 }));
  },
});

// The grown-up who made a room can open it as the reader on another device,
// a tablet, say, without sending themselves the link.
export const readOnThisDevice = mutation({
  args: { code: v.string(), memberKey: v.string() },
  handler: async (ctx, { code, memberKey }) => {
    const room = await roomByCode(ctx, code);
    if ((await grownUp(ctx)) !== room.ownerId) throw new ConvexError("Only the grown-up who made this room can do that");
    const existing = await ctx.db
      .query("members")
      .withIndex("by_room_and_key", (q) => q.eq("roomId", room._id).eq("key", memberKey))
      .unique();
    if (existing) await ctx.db.patch("members", existing._id, { role: "reader", name: room.readerName });
    else await ctx.db.insert("members", { roomId: room._id, key: memberKey, name: room.readerName, role: "reader" });
  },
});

export const join = mutation({
  args: { code: v.string(), memberKey: v.string(), name: v.string() },
  handler: async (ctx, args) => {
    const room = await roomByCode(ctx, args.code);
    const name = clean(args.name, 40, "Your name");
    const existing = await ctx.db
      .query("members")
      .withIndex("by_room_and_key", (q) => q.eq("roomId", room._id).eq("key", args.memberKey))
      .unique();
    if (existing) {
      await ctx.db.patch("members", existing._id, { name });
      return;
    }
    const others = await ctx.db
      .query("members")
      .withIndex("by_room_and_key", (q) => q.eq("roomId", room._id))
      .take(MAX_MEMBERS + 1);
    if (others.length >= MAX_MEMBERS) throw new ConvexError("This reading room already has a full audience");
    await ctx.db.insert("members", { roomId: room._id, key: args.memberKey, name, role: "listener" });
  },
});

function readingSummary(r: Doc<"readings">) {
  return {
    id: r._id,
    storyId: r.storyId,
    title: r.title,
    wordsTotal: r.wordsTotal,
    wordsRead: r.wordsRead,
    readingMs: r.readingMs,
    helpWords: r.helpWords,
    tricky: r.tricky,
    finished: r.finished,
    at: r.endedAt ?? r._creationTime,
  };
}

export const get = query({
  args: { code: v.string(), memberKey: v.string() },
  handler: async (ctx, { code, memberKey }) => {
    const room = await ctx.db
      .query("rooms")
      .withIndex("by_code", (q) => q.eq("code", code))
      .unique();
    if (!room) return null;
    const members = await ctx.db
      .query("members")
      .withIndex("by_room_and_key", (q) => q.eq("roomId", room._id))
      .take(MAX_MEMBERS + 1);
    const me = members.find((m) => m.key === memberKey) ?? null;
    const isOwner = (await grownUp(ctx)) === room.ownerId;
    if (!me)
      return { readerName: room.readerName, isOwner, me: null, members: [], story: null, page: 0, word: 0, reading: null };
    const story = room.storyId ? await findStory(ctx, room.storyId) : null;
    const reading = room.readingId ? await ctx.db.get("readings", room.readingId) : null;
    return {
      readerName: room.readerName,
      isOwner,
      story: story && { id: story.id, title: story.title, author: story.author, source: story.source, pages: story.pages },
      page: room.page,
      word: room.word,
      reading: reading && readingSummary(reading),
      me: { id: me._id, name: me.name, role: me.role },
      // Keys never leave the server.
      members: members.map((m) => ({ id: m._id, name: m.name, role: m.role, voice: m.voice ?? false })),
    };
  },
});

// The built-in stories and whatever the family has brought in.
export const shelf = query({
  args: { code: v.string(), memberKey: v.string() },
  handler: async (ctx, { code, memberKey }) => {
    const room = await roomByCode(ctx, code);
    await memberOf(ctx, room, memberKey);
    const added = await ctx.db
      .query("shelf")
      .withIndex("by_room", (q) => q.eq("roomId", room._id))
      .order("desc")
      .take(50);
    return [
      ...added.map((s) => ({ id: s.storyId, title: s.title, author: `Added by ${s.addedBy}`, pages: s.pages, added: true })),
      ...builtInStories.map((s) => ({ id: s.id, title: s.title, author: s.author, pages: s.pages.length, added: false })),
    ];
  },
});

export const startReading = mutation({
  args: { code: v.string(), memberKey: v.string(), storyId: v.string() },
  handler: async (ctx, args) => {
    const { room } = await readerOf(ctx, args.code, args.memberKey);
    const story = await findStory(ctx, args.storyId);
    if (!story) throw new ConvexError("That story isn't here any more");
    const readingId = await ctx.db.insert("readings", {
      roomId: room._id,
      storyId: story.id,
      title: story.title,
      readerName: room.readerName,
      wordsTotal: story.pages.reduce((n, p) => n + pageWords(p).length, 0),
      wordsRead: 0,
      readingMs: 0,
      helpWords: [],
      tricky: [],
      finished: false,
    });
    await ctx.db.patch("rooms", room._id, { storyId: story.id, readingId, page: 0, word: 0, lastActive: Date.now() });
  },
});

export const closeBook = mutation({
  args: { code: v.string(), memberKey: v.string() },
  handler: async (ctx, args) => {
    const { room } = await readerOf(ctx, args.code, args.memberKey);
    await ctx.db.patch("rooms", room._id, { storyId: undefined, readingId: undefined, page: 0, word: 0 });
  },
});

// The reader's place in the story, sent as they read.
export const setPlace = mutation({
  args: { code: v.string(), memberKey: v.string(), page: v.number(), word: v.number() },
  handler: async (ctx, args) => {
    const { room } = await readerOf(ctx, args.code, args.memberKey);
    if (!room.storyId) return;
    const story = await findStory(ctx, room.storyId);
    if (!story) return;
    const page = Math.max(0, Math.min(story.pages.length - 1, Math.floor(args.page)));
    const word = Math.max(0, Math.min(1000, Math.floor(args.word)));
    if (page !== room.page || word !== room.word) await ctx.db.patch("rooms", room._id, { page, word });
    await touch(ctx, room);
  },
});

// How the reading is going, sent by the reader's screen at each page turn and
// at the end.
export const progress = mutation({
  args: {
    code: v.string(),
    memberKey: v.string(),
    wordsRead: v.number(),
    readingMs: v.number(),
    tricky: v.array(v.string()),
    finished: v.boolean(),
  },
  handler: async (ctx, args) => {
    const { room } = await readerOf(ctx, args.code, args.memberKey);
    if (!room.readingId) return;
    const reading = await ctx.db.get("readings", room.readingId);
    if (!reading || reading.finished) return;
    await ctx.db.patch("readings", reading._id, {
      wordsRead: Math.max(0, Math.min(reading.wordsTotal, Math.floor(args.wordsRead))),
      readingMs: Math.max(0, Math.min(3 * 60 * 60 * 1000, Math.floor(args.readingMs))),
      tricky: args.tricky.slice(0, 8).map((w) => w.slice(0, 30)),
      finished: args.finished,
      ...(args.finished ? { endedAt: Date.now() } : {}),
    });
  },
});

// The family's recent readings, newest first, for the shelf and the card.
export const history = query({
  args: { code: v.string(), memberKey: v.string() },
  handler: async (ctx, { code, memberKey }) => {
    const room = await roomByCode(ctx, code);
    await memberOf(ctx, room, memberKey);
    const rows = await ctx.db
      .query("readings")
      .withIndex("by_room", (q) => q.eq("roomId", room._id))
      .order("desc")
      .take(30);
    return rows.filter((r) => r.wordsRead > 0).map(readingSummary);
  },
});

const CHEERS = ["Well done!", "Keep going!", "I love this story!", "You're a star!", "Ha ha!"];

export const nudge = mutation({
  args: {
    code: v.string(),
    memberKey: v.string(),
    kind: v.union(v.literal("cheer"), v.literal("word")),
    text: v.string(),
  },
  handler: async (ctx, args) => {
    const room = await roomByCode(ctx, args.code);
    const me = await memberOf(ctx, room, args.memberKey);
    if (args.kind === "cheer" && !CHEERS.includes(args.text)) throw new ConvexError("Pick one of the cheers");
    const text = clean(args.text, 40, "The word");
    const allowed = await limits.limit(ctx, "nudgePerRoom", { key: room._id });
    if (!allowed.ok) throw new ConvexError("Slow down a little: one at a time");
    await ctx.db.insert("nudges", { roomId: room._id, from: me.name, kind: args.kind, text });
    if (args.kind === "word" && room.readingId) {
      const reading = await ctx.db.get("readings", room.readingId);
      if (reading && !reading.finished && !reading.helpWords.includes(text) && reading.helpWords.length < 20) {
        await ctx.db.patch("readings", reading._id, { helpWords: [...reading.helpWords, text] });
      }
    }
  },
});

export const cheers = query({ args: {}, handler: async () => CHEERS });

export const recentNudges = query({
  args: { code: v.string(), memberKey: v.string() },
  handler: async (ctx, { code, memberKey }) => {
    const room = await roomByCode(ctx, code);
    await memberOf(ctx, room, memberKey);
    const rows = await ctx.db
      .query("nudges")
      .withIndex("by_room", (q) => q.eq("roomId", room._id))
      .order("desc")
      .take(5);
    return rows.map((n) => ({ id: n._id, from: n.from, kind: n.kind, text: n.text, at: n._creationTime }));
  },
});

// A reading room lasts as long as the family uses it. Rooms nobody has opened
// for 60 days are cleared out, with everything in them.
export const clearOld = internalMutation({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - 60 * 24 * 60 * 60 * 1000;
    const old = await ctx.db
      .query("rooms")
      .withIndex("by_lastActive", (q) => q.lt("lastActive", cutoff))
      .take(20);
    for (const room of old) {
      const members = await ctx.db
        .query("members")
        .withIndex("by_room_and_key", (q) => q.eq("roomId", room._id))
        .take(MAX_MEMBERS + 5);
      for (const m of members) await ctx.db.delete("members", m._id);
      for (const table of ["nudges", "shelf", "readings"] as const) {
        const rows = await ctx.db
          .query(table)
          .withIndex("by_room", (q) => q.eq("roomId", room._id))
          .take(500);
        for (const r of rows) await ctx.db.delete(table, r._id);
      }
      await ctx.db.delete("rooms", room._id);
    }
  },
});
