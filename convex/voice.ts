import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { action, env, internalMutation } from "./_generated/server";
import { limits } from "./limits";
import { memberOf, roomByCode } from "./rooms";

// The reader's voice goes straight from their browser to AssemblyAI's live
// speech to text. The API key never leaves the server: each stream gets its
// own token, good for one minute to connect and ten minutes of reading.

export const allow = internalMutation({
  args: { code: v.string(), memberKey: v.string() },
  handler: async (ctx, { code, memberKey }) => {
    const room = await roomByCode(ctx, code);
    const me = await memberOf(ctx, room, memberKey);
    if (me.role !== "reader") throw new ConvexError("Only the reader's microphone listens");
    const perRoom = await limits.limit(ctx, "voicePerRoom", { key: room._id });
    if (!perRoom.ok) throw new ConvexError("Time for a little rest. The microphone can listen again in a minute.");
    const global = await limits.limit(ctx, "voiceGlobal");
    if (!global.ok) throw new ConvexError("Lots of readers right now. Please try again in a few minutes.");
  },
});

export const token = action({
  args: { code: v.string(), memberKey: v.string() },
  handler: async (ctx, args): Promise<string> => {
    await ctx.runMutation(internal.voice.allow, args);
    const key = env.ASSEMBLYAI_API_KEY;
    const res = await fetch("https://token.assemblyai.com/v1/token", {
      method: "POST",
      headers: { authorization: key, "content-type": "application/json" },
      body: JSON.stringify({
        product: "streaming",
        expires_in_seconds: 60,
        max_session_duration_seconds: 600,
      }),
    });
    if (!res.ok) {
      console.error("AssemblyAI token request failed", res.status, await res.text());
      throw new ConvexError("Listening isn't working right now. Please try again.");
    }
    const { token } = (await res.json()) as { token?: string };
    if (!token) throw new ConvexError("Listening isn't working right now. Please try again.");
    return token;
  },
});
