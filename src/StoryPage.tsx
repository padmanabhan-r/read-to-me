import { normalise } from "./lib/follow";

// One page of the story in large, friendly type. Words before `read` are lit;
// the word at `read` is underlined as the one to say next. Word positions
// match pageWords(): tokens with no letters or digits are shown but not counted.
export function StoryPage({
  text,
  read,
  showNext,
  onWord,
}: {
  text: string;
  read: number;
  showNext: boolean;
  onWord?: (word: string, index: number) => void;
}) {
  let index = 0;
  // The story is for reading aloud, not selecting: a tap on a word must never start a text selection, which on a
  // phone opens the browser's own search sheet over the page.
  return (
    <div className="story-text font-story text-[1.75rem] leading-[1.9] sm:text-4xl sm:leading-[1.8]">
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
                <span className={`rounded-md px-[0.08em] ${state}`}>{token}</span>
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
