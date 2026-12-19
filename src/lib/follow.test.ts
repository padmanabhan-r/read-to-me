import { describe, expect, it } from "vitest";
import { follow, keyTerms, pageWords, sounds } from "./follow";
import { builtInStories, paginate } from "../../convex/stories";

const page = pageWords(
  "Once upon a time there were four little Rabbits, and their names were Flopsy, Mopsy, Cotton-tail, and Peter.",
);
const said = (text: string) => text.split(" ");

describe("follow", () => {
  it("lights up every word read in order", () => {
    expect(follow(page, 0, said("once upon a time"))).toBe(4);
  });

  it("carries on from where the reader was", () => {
    expect(follow(page, 4, said("there were four"))).toBe(7);
  });

  it("counts a skipped small word as read", () => {
    // "a" dropped between "upon" and "time".
    expect(follow(page, 0, said("once upon time"))).toBe(4);
  });

  it("ignores a repeated word instead of jumping ahead", () => {
    expect(follow(page, 0, said("once once upon upon a"))).toBe(3);
  });

  it("never moves backwards when the reader goes back to try again", () => {
    expect(follow(page, 6, said("once upon"))).toBe(6);
  });

  it("matches a hyphenated word said as two", () => {
    const at = follow(page, 0, said("once upon a time there were four little rabbits and their names were flopsy mopsy cotton tail and peter"));
    expect(at).toBe(page.length);
  });

  it("forgives a plural and a one-letter slip on a long word", () => {
    expect(follow(page, 7, said("little rabbit and"))).toBe(10);
    expect(sounds("mcgreggor", "mcgregor")).toBe(true);
  });

  it("does not let a common word leap far down the page", () => {
    // "and" appears at index 9 and again near the end; from the start it is too far to reach.
    expect(follow(page, 0, said("and"))).toBe(0);
  });

  it("ignores words that are not on the page", () => {
    expect(follow(page, 0, said("um so once upon"))).toBe(2);
  });
});

describe("keyTerms", () => {
  it("picks out names, including after Mr. and Mrs.", () => {
    const terms = keyTerms(["The rabbits met Mr. McGregor and old Mrs. Rabbit near Flopsy."]);
    expect(terms).toEqual(["McGregor", "Rabbit", "Flopsy"]);
  });
});

describe("the built-in stories", () => {
  it("are broken into short pages", () => {
    for (const story of builtInStories) {
      expect(story.pages.length).toBeGreaterThan(1);
      for (const p of story.pages) {
        // A page only runs long when one paragraph is long on its own.
        const paragraphs = p.split("\n");
        if (paragraphs.length > 1) expect(p.split(/\s+/).length).toBeLessThanOrEqual(45);
      }
    }
  });

  it("keeps paragraphs whole", () => {
    expect(paginate(["one two three", "four five", "six"], 4)).toEqual(["one two three", "four five\nsix"]);
  });
});
