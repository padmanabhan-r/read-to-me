"use node";

import { Firecrawl } from "firecrawl";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { action, env } from "./_generated/server";
import { Id } from "./_generated/dataModel";

// Brings in a story from a web page a grown-up chooses: Firecrawl reads the
// page, and the story's paragraphs become short pages to read aloud.

const MAX_WORDS = 2500;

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

// Turns the page's markdown into plain paragraphs of story text.
export function storyParagraphs(markdown: string): string[] {
  const paragraphs: string[] = [];
  let words = 0;
  for (const block of markdown.split(/\n\s*\n/)) {
    const text = block
      .replace(/!\[[^\]]*\]\([^)]*\)/g, "") // images
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // links keep their words
      .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, "") // headings, quotes, list marks
      .replace(/[*_`~|]/g, "") // emphasis, code, tables
      .replace(/\s+/g, " ")
      .trim();
    const count = text.split(" ").filter((w) => /\p{L}/u.test(w)).length;
    // Menus, captions and footers are short or mostly symbols; story text isn't.
    const letters = text.replace(/[^\p{L}]/gu, "").length;
    if (count < 4 || letters < text.length * 0.6) continue;
    paragraphs.push(text);
    words += count;
    if (words >= MAX_WORDS) break;
  }
  return paragraphs;
}

export const fromLink = action({
  args: { url: v.string(), visitorKey: v.string() },
  handler: async (ctx, args): Promise<{ storyId: Id<"stories">; title: string; pages: number }> => {
    const url = checkUrl(args.url);
    const apiKey = env.FIRECRAWL_API_KEY;
    if (!apiKey) throw new ConvexError("Bringing in stories from links isn't switched on yet");
    await ctx.runMutation(internal.stories_store.allowImport, { visitorKey: args.visitorKey });

    const firecrawl = new Firecrawl({ apiKey });
    let markdown = "";
    let title = "";
    try {
      const page = await firecrawl.scrape(url.toString(), { formats: ["markdown"], onlyMainContent: true });
      markdown = page.markdown ?? "";
      title = String(page.metadata?.title ?? "");
    } catch (err) {
      console.error("Firecrawl scrape failed", err);
      throw new ConvexError("That page couldn't be read. Check the link, or try another page.");
    }
    const paragraphs = storyParagraphs(markdown);
    const total = paragraphs.reduce((n, p) => n + p.split(" ").length, 0);
    if (total < 30) throw new ConvexError("There doesn't seem to be a story on that page");

    const cleanTitle = (title.split(/ [|–-] /)[0] || url.hostname).trim().slice(0, 80);
    return await ctx.runMutation(internal.stories_store.save, {
      title: cleanTitle,
      source: url.toString(),
      paragraphs,
    });
  },
});
