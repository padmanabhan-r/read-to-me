import { ConvexError, v } from "convex/values";
import { internalMutation } from "./_generated/server";
import { limits } from "./limits";
import { paginate } from "./stories";

export const allowImport = internalMutation({
  args: { visitorKey: v.string() },
  handler: async (ctx, { visitorKey }) => {
    const mine = await limits.limit(ctx, "importPerVisitor", { key: visitorKey });
    if (!mine.ok) throw new ConvexError("That's a lot of new stories. Try again in a little while.");
    const all = await limits.limit(ctx, "importGlobal");
    if (!all.ok) throw new ConvexError("Lots of stories are being brought in right now. Try again soon.");
  },
});

export const save = internalMutation({
  args: { title: v.string(), source: v.string(), paragraphs: v.array(v.string()) },
  handler: async (ctx, { title, source, paragraphs }) => {
    const pages = paginate(paragraphs, 45);
    const storyId = await ctx.db.insert("stories", { title: title || "A new story", source, pages });
    return { storyId, title: title || "A new story", pages: pages.length };
  },
});
