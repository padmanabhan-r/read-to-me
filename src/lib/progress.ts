// Small helpers for the progress card and the reading history.

// Too short a reading says nothing about pace.
const MIN_MS_FOR_PACE = 20_000;

export function wordsPerMinute(words: number, ms: number): number | null {
  if (ms < MIN_MS_FOR_PACE || words < 10) return null;
  return Math.round(words / (ms / 60_000));
}

export function minutesLabel(ms: number): string {
  const minutes = ms / 60_000;
  if (minutes < 1) return "under a minute";
  const rounded = Math.round(minutes);
  return `${rounded} ${rounded === 1 ? "minute" : "minutes"}`;
}

// How this reading's pace compares with the last finished one.
export function paceChange(now: number | null, before: number | null): string | null {
  if (now === null || before === null) return null;
  const diff = now - before;
  if (Math.abs(diff) < 3) return "About the same pace as last time.";
  return diff > 0 ? `${diff} more words a minute than last time!` : `A little slower than last time, and that's fine.`;
}

export function dayLabel(at: number, now = Date.now()): string {
  const day = (t: number) => new Date(t).toDateString();
  if (day(at) === day(now)) return "Today";
  if (day(at) === day(now - 24 * 60 * 60 * 1000)) return "Yesterday";
  return new Date(at).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" });
}

// The word as a child would see it on a card: no quotes or full stops.
export function bareWord(text: string): string {
  return text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
}
