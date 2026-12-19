import { v } from "convex/values";
import { Presence } from "@convex-dev/presence";
import { components } from "./_generated/api";
import { mutation, query } from "./_generated/server";
import { memberOf, roomByCode } from "./rooms";

export const presence = new Presence(components.presence);

// The browser sends its private member key; the presence list only ever holds
// the member's id, so nobody can read another person's key from it.
export const heartbeat = mutation({
  args: { roomId: v.string(), userId: v.string(), sessionId: v.string(), interval: v.number() },
  handler: async (ctx, { roomId, userId, sessionId, interval }) => {
    const room = await roomByCode(ctx, roomId);
    const me = await memberOf(ctx, room, userId);
    return await presence.heartbeat(ctx, roomId, me._id, sessionId, interval);
  },
});

export const list = query({
  args: { roomToken: v.string() },
  handler: async (ctx, { roomToken }) => await presence.list(ctx, roomToken),
});

export const disconnect = mutation({
  args: { sessionToken: v.string() },
  handler: async (ctx, { sessionToken }) => await presence.disconnect(ctx, sessionToken),
});
