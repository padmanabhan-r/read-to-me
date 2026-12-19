"use node";

import { Firecrawl } from "firecrawl";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { action, env } from "./_generated/server";
import { Id } from "./_generated/dataModel";
import { storyParagraphs, storyTitle } from "./storyText";

// Brings in a story from a web page a grown-up chooses: Firecrawl reads the
// page, and the story's paragraphs become short pages to read aloud.

// Sites that ask not to be fetched by software.
const REFUSED_HOSTS = ["gutenberg.org"];

function checkUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new ConvexError("That doesn't look like a web link. Copy the whole address, starting with https://");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new ConvexError("Only web links work here");
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || /^[\d.]+$/.test(host) || host.includes(":") || !host.includes(".")) {
    throw new ConvexError("Only public web pages work here");
  }
  if (REFUSED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) {
    throw new ConvexError("Project Gutenberg asks not to be read by apps. Try Wikisource or another site.");
  }
  return url;
}

export const fromLink = action({
  args: { url: v.string(), code: v.string(), memberKey: v.string() },
  handler: async (ctx, args): Promise<{ storyId: Id<"stories">; title: string; pages: number }> => {
    const url = checkUrl(args.url);
    const apiKey = env.FIRECRAWL_API_KEY;
    if (!apiKey) throw new ConvexError("Bringing in stories from links isn't switched on yet");
    await ctx.runMutation(internal.stories_store.allowImport, { code: args.code, memberKey: args.memberKey });

    const firecrawl = new Firecrawl({ apiKey });
    let markdown = "";
    let title = "";
    try {
      const page = await firecrawl.scrape(url.toString(), {
        formats: ["markdown"],
        onlyMainContent: true,
        // Page chrome and editors' notes, on Wikisource and most other sites.
        excludeTags: ["nav", "header", "footer", "aside", "#headerContainer", ".wst-header", ".ws-noexport", ".mw-editsection", "sup.reference", ".references", ".navbox"],
      });
      markdown = page.markdown ?? "";
      title = String(page.metadata?.title ?? "");
    } catch (err) {
      console.error("Firecrawl scrape failed", err);
      throw new ConvexError("That page couldn't be read. Check the link, or try another page.");
    }
    const paragraphs = storyParagraphs(markdown);
    const total = paragraphs.reduce((n, p) => n + p.split(" ").length, 0);
    if (total < 30) throw new ConvexError("There doesn't seem to be a story on that page");

    const cleanTitle = storyTitle(title, url.hostname);
    return await ctx.runMutation(internal.stories_store.save, {
      code: args.code,
      memberKey: args.memberKey,
      title: cleanTitle,
      source: url.toString(),
      paragraphs,
    });
  },
});
