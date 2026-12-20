import { useEffect, useRef } from "react";
import { normalise } from "./lib/follow";

// One page of the story in large, friendly type. Words before `read` are lit;
// the word at `read` is underlined as the one to say next. Word positions
// match pageWords(): tokens with no letters or digits are shown but not counted.
export function StoryPage({
  text,
  read,
  showNext,
  onWord,
  follow = true,
}: {
  text: string;
  read: number;
  showNext: boolean;
  onWord?: (word: string, index: number) => void;
  follow?: boolean;
}) {
  // Follow the reading on a small screen: when the word being read is about to drop below the screen (a long page on
  // a phone), scroll gently so it sits a little above the middle. Nothing moves at the start of a page or while the
  // word is in view, so a page that fits (a laptop) stays still. A new page brings its first line back into view.
  const box = useRef<HTMLDivElement>(null);
  const shown = useRef(text);
  useEffect(() => {
    const el = box.current;
    if (!el || !follow) return;
    const h = window.innerHeight;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    if (shown.current !== text) {
      shown.current = text;
      const top = el.getBoundingClientRect().top;
      if (top < 0) window.scrollBy({ top: top - h * 0.1, behavior });
      return;
    }
    if (read === 0) return;
    const words = el.querySelectorAll<HTMLElement>("[data-w]");
    const word = words[Math.min(read, words.length - 1)];
    if (!word) return;
    const r = word.getBoundingClientRect();
    if (r.top >= 0 && r.bottom <= h * 0.85) return;
    window.scrollBy({ top: r.top - h * 0.4, behavior });
  }, [read, text, follow]);
  let index = 0;
  // The story is for reading aloud, not selecting: a tap on a word must never start a text selection, which on a
  // phone opens the browser's own search sheet over the page.
  return (
    <div ref={box} className="story-text font-story text-[1.75rem] leading-[1.9] sm:text-4xl sm:leading-[1.8]">
      {text.split("\n").map((paragraph, p) => (
        <p key={p} className="mb-5 last:mb-0">
          {paragraph
            .split(/\s+/)
            .filter(Boolean)
            .map((token, t) => {
              const counted = normalise(token).length > 0;
              const i = counted ? index++ : -1;
              const state = !counted ? "" : i < read ? "word-read" : i === read && showNext ? "word-next" : "";
              const word = (
                <span data-w={counted ? i : undefined} className={`rounded-md px-[0.08em] ${state}`}>{token}</span>
              );
              return (
                <span key={t}>
                  {onWord && counted ? (
                    <button
                      type="button"
                      className="cursor-pointer rounded-md hover:bg-line focus-visible:outline-2 focus-visible:outline-sky"
                      onClick={() => onWord(token.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""), i)}
                    >
                      {word}
                    </button>
                  ) : (
                    word
                  )}{" "}
                </span>
              );
            })}
        </p>
      ))}
    </div>
  );
}
