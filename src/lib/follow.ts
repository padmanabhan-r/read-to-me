// Following a young reader through a page: turning what the speech service
// heard into "how far along the page are they?".
//
// Children skip small words, say a word twice, go back to try again, and say
// "cotton-tail" as two words. The speech service also drops or changes short
// words. So matching is forgiving: each heard word may match a page word a few
// places ahead (the words in between count as read), near-misses count, and
// anything that matches nothing is ignored.

export type PageWord = {
  // The word as printed, with its punctuation, for display.
  text: string;
  // Lower case letters and digits only, for matching.
  key: string;
};

export function normalise(word: string): string {
  return word
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]/g, "");
}

export function pageWords(page: string): PageWord[] {
  return page
    .split(/\s+/)
    .filter(Boolean)
    .map((text) => ({ text, key: normalise(text) }))
    .filter((w) => w.key.length > 0);
}

// How far ahead of the expected word a heard word may land. Small enough that
// a common word ("the") can't jump the reader halfway down the page.
const LOOKAHEAD = 3;

function editDistanceAtMost1(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

export function sounds(heard: string, printed: string): boolean {
  if (!heard || !printed) return false;
  if (heard === printed) return true;
  // Plurals and the like: "rabbit" for "rabbits".
  if (printed.length >= 4 && (printed.startsWith(heard) || heard.startsWith(printed))) {
    return Math.abs(printed.length - heard.length) <= 2;
  }
  // One letter out on a longer word: "mcgreggor" for "mcgregor".
  return printed.length >= 5 && editDistanceAtMost1(heard, printed);
}

// Moves the reader's place forward through `page` for the words heard since
// `from`. Never moves backwards: once a word has lit up it stays lit.
export function follow(page: PageWord[], from: number, heard: string[]): number {
  let at = from;
  const spoken = heard.map(normalise).filter(Boolean);
  for (let s = 0; s < spoken.length && at < page.length; s++) {
    const word = spoken[s];
    const joined = s + 1 < spoken.length ? word + spoken[s + 1] : null;
    for (let ahead = 0; ahead <= LOOKAHEAD && at + ahead < page.length; ahead++) {
      const printed = page[at + ahead].key;
      // "cotton tail" heard for "Cotton-tail".
      if (joined && joined === printed) {
        at += ahead + 1;
        s++;
        break;
      }
      if (sounds(word, printed)) {
        at += ahead + 1;
        break;
      }
    }
  }
  return at;
}

// Names and unusual words on a page, to help the speech service with them.
// Proper nouns only: the service's own advice is to keep the list short.
export function keyTerms(pages: string[], max = 40): string[] {
  const terms = new Set<string>();
  for (const page of pages) {
    const words = page.split(/\s+/);
    for (let i = 1; i < words.length; i++) {
      const prev = words[i - 1];
      const startsSentence = /[.!?:;"']$/.test(prev) && !/^(Mr|Mrs|Dr|St)\.$/.test(prev);
      if (/^(Mr|Mrs|Dr|St)\.$/.test(words[i])) continue;
      const clean = words[i].replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, "");
      if (!startsSentence && /^[A-Z][a-z]/.test(clean) && clean.length <= 50) terms.add(clean);
    }
  }
  return [...terms].slice(0, max);
}
