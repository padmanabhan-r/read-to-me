import { ConvexError, v } from "convex/values";
import { internalMutation } from "./_generated/server";
import { limits } from "./limits";
import { paginate } from "./stories";
import { memberOf, roomByCode } from "./rooms";

// Only people in a reading room can bring stories into it, a few at a time.
export const allowImport = internalMutation({
  args: { code: v.string(), memberKey: v.string() },
  handler: async (ctx, { code, memberKey }) => {
    const room = await roomByCode(ctx, code);
    const me = await memberOf(ctx, room, memberKey);
    const mine = await limits.limit(ctx, "importPerVisitor", { key: me._id });
    if (!mine.ok) throw new ConvexError("That's a lot of new stories. Try again in a little while.");
    const all = await limits.limit(ctx, "importGlobal");
    if (!all.ok) throw new ConvexError("Lots of stories are being brought in right now. Try again soon.");
  },
});

// Saves the story and puts it on the family's shelf.
export const save = internalMutation({
  args: {
    code: v.string(),
    memberKey: v.string(),
    title: v.string(),
    source: v.string(),
    paragraphs: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const room = await roomByCode(ctx, args.code);
    const me = await memberOf(ctx, room, args.memberKey);
    const title = args.title || "A new story";
    const pages = paginate(args.paragraphs, 45);
    const storyId = await ctx.db.insert("stories", { title, source: args.source, pages });
    await ctx.db.insert("shelf", { roomId: room._id, storyId, title, pages: pages.length, addedBy: me.name });
    return { storyId, title, pages: pages.length };
  },
});
