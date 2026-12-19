import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import { memberOf, roomByCode } from "./rooms";

// Live voice goes straight from one browser to the other. To find each other,
// the two browsers swap a few small setup messages through here: an offer, an
// answer, and the network addresses each can be reached on. Each message is
// deleted as soon as it is read.

const MAX_INBOX = 200;

export const setVoice = mutation({
  args: { code: v.string(), memberKey: v.string(), on: v.boolean() },
  handler: async (ctx, { code, memberKey, on }) => {
    const room = await roomByCode(ctx, code);
    const me = await memberOf(ctx, room, memberKey);
    if ((me.voice ?? false) !== on) await ctx.db.patch("members", me._id, { voice: on });
  },
});

export const send = mutation({
  args: { code: v.string(), memberKey: v.string(), to: v.id("members"), data: v.string() },
  handler: async (ctx, { code, memberKey, to, data }) => {
    const room = await roomByCode(ctx, code);
    const me = await memberOf(ctx, room, memberKey);
    const them = await ctx.db.get("members", to);
    if (!them || them.roomId !== room._id || them._id === me._id) throw new ConvexError("They aren't in this room");
    if (data.length > 20_000) throw new ConvexError("That message is too big");
    const waiting = await ctx.db
      .query("signals")
      .withIndex("by_to", (q) => q.eq("to", to))
      .take(MAX_INBOX);
    if (waiting.length >= MAX_INBOX) return;
    await ctx.db.insert("signals", { roomId: room._id, from: me._id, to, data });
  },
});

export const inbox = query({
  args: { code: v.string(), memberKey: v.string() },
  handler: async (ctx, { code, memberKey }) => {
    const room = await roomByCode(ctx, code);
    const me = await memberOf(ctx, room, memberKey);
    const rows = await ctx.db
      .query("signals")
      .withIndex("by_to", (q) => q.eq("to", me._id))
      .take(MAX_INBOX);
    return rows.map((s) => ({ id: s._id, from: s.from, data: s.data }));
  },
});

export const ack = mutation({
  args: { code: v.string(), memberKey: v.string(), ids: v.array(v.id("signals")) },
  handler: async (ctx, { code, memberKey, ids }) => {
    const room = await roomByCode(ctx, code);
    const me = await memberOf(ctx, room, memberKey);
    for (const id of ids.slice(0, MAX_INBOX)) {
      const s = await ctx.db.get("signals", id);
      if (s && s.to === me._id) await ctx.db.delete("signals", id);
    }
  },
});

// Anything left unread for ten minutes belongs to a call that has ended.
export const clearStale = internalMutation({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - 10 * 60 * 1000;
    const stale = await ctx.db
      .query("signals")
      .withIndex("by_creation_time", (q) => q.lt("_creationTime", cutoff))
      .take(500);
    for (const s of stale) await ctx.db.delete("signals", s._id);
  },
});
