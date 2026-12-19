// Turns a web page's markdown into the plain story text a child reads aloud,
// leaving out menus, headers, catalogue lines and notes.

export const MAX_WORDS = 2500;

// Lines that belong to the site, not the story.
const SITE_LINE =
  /other versions of this work|wikisource|wikipedia|public domain|creative commons|license|licence|retrieved from|this work is|notes and references|table of contents|^contents$|copyright|all rights reserved|cookie|sign in|log in|subscribe|share this|advertisement/i;

function cleanLine(line: string): string {
  return line
    .replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, "") // invisible characters
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "") // images
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // links keep their words
    .replace(/\[\d+\]|\[[a-z]\]/g, "") // footnote marks
    .replace(/\\([\\`*_{}[\]()#+\-.!|>~])/g, "$1") // markdown escapes
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/, "") // headings, quotes, list marks
    .replace(/[*_`~|]/g, "") // emphasis, code, tables
    .replace(/\s+/g, " ")
    .trim();
}

function wordCount(text: string): number {
  return text.split(" ").filter((w) => /\p{L}/u.test(w)).length;
}

function looksLikeText(line: string): boolean {
  if (!line || SITE_LINE.test(line)) return false;
  if (/\d{4,}/.test(line)) return false; // catalogue numbers, dates in page chrome
  const letters = line.replace(/[^\p{L}]/gu, "").length;
  return letters >= line.length * 0.6 && wordCount(line) >= 2; // not mostly symbols
}

// Story sentences end in punctuation; titles and menu items don't. A verse line
// without punctuation stays when the story line right after it carries it on,
// even across a paragraph break (poems often put each line in its own).
const ENDS = /[.!?,;:"'’”)—–-]$/;
const CARRIES_ON = /^(\p{Ll}|(And|But|Or|So|Then|For|Nor|Yet)\b)/u;

// Each paragraph of the page becomes one paragraph of the story, keeping only
// the lines that read as story text.
export function storyParagraphs(markdown: string): string[] {
  const lines = markdown
    .split(/\n\s*\n/)
    .flatMap((block, b) => block.split("\n").map((raw) => ({ b, text: cleanLine(raw) })))
    .filter((l) => l.text);
  const keep = new Array<boolean>(lines.length).fill(false);
  for (let i = lines.length - 1; i >= 0; i--) {
    const { text } = lines[i];
    if (!looksLikeText(text)) continue;
    keep[i] = ENDS.test(text) || (i + 1 < lines.length && keep[i + 1] && CARRIES_ON.test(lines[i + 1].text));
  }

  const paragraphs: string[] = [];
  let words = 0;
  let block = -1;
  for (let i = 0; i < lines.length && words < MAX_WORDS; i++) {
    if (!keep[i]) continue;
    if (lines[i].b === block) paragraphs[paragraphs.length - 1] += ` ${lines[i].text}`;
    else paragraphs.push(lines[i].text);
    block = lines[i].b;
    words += wordCount(lines[i].text);
  }
  // A page's top can hold a short blurb before the story; drop leading
  // fragments until the first real sentence.
  while (paragraphs.length > 1 && wordCount(paragraphs[0]) < 4) paragraphs.shift();
  return paragraphs;
}

// "English Fairy Tales/The Story of the Three Little Pigs - Wikisource" -> "The Story of the Three Little Pigs"
export function storyTitle(raw: string, fallback: string): string {
  const first = raw.split(/ [|–—-] /)[0] ?? "";
  const last = first.split("/").pop() ?? "";
  const title = last
    .replace(/^\d+\\?\.\s*/, "")
    .replace(/\s+/g, " ")
    .trim();
  return (title || fallback).slice(0, 80);
}
