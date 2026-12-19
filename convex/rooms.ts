import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query, QueryCtx } from "./_generated/server";
import { Doc } from "./_generated/dataModel";
import { builtInStories } from "./stories";
import { limits } from "./limits";

const CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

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
  if (!room) throw new ConvexError("This reading link doesn't work any more");
  return room;
}

export async function memberOf(ctx: QueryCtx, room: Doc<"rooms">, key: string) {
  const member = await ctx.db
    .query("members")
    .withIndex("by_room_and_key", (q) => q.eq("roomId", room._id).eq("key", key))
    .unique();
  if (!member) throw new ConvexError("Join the story first");
  return member;
}

export async function findStory(ctx: QueryCtx, storyId: string) {
  const builtIn = builtInStories.find((s) => s.id === storyId);
  if (builtIn) return builtIn;
  const id = ctx.db.normalizeId("stories", storyId);
  const stored = id ? await ctx.db.get("stories", id) : null;
  if (!stored) return null;
  return { id: stored._id as string, title: stored.title, author: "", source: stored.source, pages: stored.pages };
}

export const stories = query({
  args: {},
  handler: async () =>
    builtInStories.map((s) => ({ id: s.id, title: s.title, author: s.author, pages: s.pages.length })),
});

export const create = mutation({
  args: { storyId: v.string(), readerName: v.string(), memberKey: v.string() },
  handler: async (ctx, args) => {
    const story = await findStory(ctx, args.storyId);
    if (!story) throw new ConvexError("That story isn't here any more");
    const allowed = await limits.limit(ctx, "roomsGlobal");
    if (!allowed.ok) throw new ConvexError("Lots of stories are open right now. Try again in a few minutes.");
    const readerName = clean(args.readerName, 40, "The reader's name");
    const code = newCode();
    const roomId = await ctx.db.insert("rooms", {
      code,
      storyId: story.id,
      readerName,
      page: 0,
      word: 0,
    });
    await ctx.db.insert("members", { roomId, key: args.memberKey, name: readerName, role: "reader" });
    return code;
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
      .take(10);
    if (others.length >= 6) throw new ConvexError("This story already has a full audience");
    await ctx.db.insert("members", { roomId: room._id, key: args.memberKey, name, role: "listener" });
  },
});

export const get = query({
  args: { code: v.string(), memberKey: v.string() },
  handler: async (ctx, { code, memberKey }) => {
    const room = await ctx.db
      .query("rooms")
      .withIndex("by_code", (q) => q.eq("code", code))
      .unique();
    if (!room) return null;
    const story = await findStory(ctx, room.storyId);
    if (!story) return null;
    const members = await ctx.db
      .query("members")
      .withIndex("by_room_and_key", (q) => q.eq("roomId", room._id))
      .take(10);
    const me = members.find((m) => m.key === memberKey) ?? null;
    return {
      readerName: room.readerName,
      story: { title: story.title, author: story.author, source: story.source, pages: story.pages },
      page: room.page,
      word: room.word,
      me: me && { id: me._id, name: me.name, role: me.role },
      // Only the joined see who else is here; keys never leave the server.
      members: me ? members.map((m) => ({ id: m._id, name: m.name, role: m.role })) : [],
    };
  },
});

// The reader's place in the story, sent as they read.
export const setPlace = mutation({
  args: { code: v.string(), memberKey: v.string(), page: v.number(), word: v.number() },
  handler: async (ctx, args) => {
    const room = await roomByCode(ctx, args.code);
    const me = await memberOf(ctx, room, args.memberKey);
    if (me.role !== "reader") throw new ConvexError("Only the reader turns the pages");
    const story = await findStory(ctx, room.storyId);
    if (!story) return;
    const page = Math.max(0, Math.min(story.pages.length - 1, Math.floor(args.page)));
    const word = Math.max(0, Math.min(1000, Math.floor(args.word)));
    if (page !== room.page || word !== room.word) await ctx.db.patch("rooms", room._id, { page, word });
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

// Reading sessions are for the evening they happen in. Old rooms, their
// members and their cheers are cleared out after two days.
export const clearOld = internalMutation({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - 2 * 24 * 60 * 60 * 1000;
    const old = await ctx.db
      .query("rooms")
      .withIndex("by_creation_time", (q) => q.lt("_creationTime", cutoff))
      .take(50);
    for (const room of old) {
      const members = await ctx.db
        .query("members")
        .withIndex("by_room_and_key", (q) => q.eq("roomId", room._id))
        .take(100);
      for (const m of members) await ctx.db.delete("members", m._id);
      const nudges = await ctx.db
        .query("nudges")
        .withIndex("by_room", (q) => q.eq("roomId", room._id))
        .take(500);
      for (const n of nudges) await ctx.db.delete("nudges", n._id);
      await ctx.db.delete("rooms", room._id);
    }
  },
});
