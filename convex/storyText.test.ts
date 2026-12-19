import { describe, expect, it } from "vitest";
import { storyParagraphs, storyTitle } from "./storyText";

const wikisourceTop = `English Fairy Tales/The Story of the Three Little Pigs
English Fairy Tales/The Story of the Three Little Pigs
For other versions of this work, see The Three Little Pigs.
Jack and the Beanstalk
byJoseph Jacobs 14\\. The Story of the Three Little Pigs

The Master and his Pupil
Notes and References: tale 14
675031English Fairy Tales — 14\\. The Story of the Three Little PigsJoseph Jacobs
The Story of the Three Little Pigs
Once upon a time when pigs spoke rhyme

And monkeys chewed tobacco,

And hens took snuff to make them tough,

THERE was an old sow with three little pigs, and as she had not enough to keep them, she sent them out to seek their fortune.

"No, no, by the hair of my chiny chin chin."
\u200bThe wolf then answered to that:`;

describe("storyParagraphs", () => {
  const paragraphs = storyParagraphs(wikisourceTop);
  const all = paragraphs.join(" ");

  it("leaves out the site's header, links and catalogue lines", () => {
    expect(all).not.toMatch(/other versions|Beanstalk|Master and his Pupil|Notes and References|675031|byJoseph/);
  });

  it("keeps the story, verse and dialogue", () => {
    expect(paragraphs.slice(0, 2)).toEqual(["Once upon a time when pigs spoke rhyme", "And monkeys chewed tobacco,"]);
    expect(all).not.toMatch(/Pigs Once/);
    expect(all).toContain("THERE was an old sow with three little pigs");
    expect(all).toContain('"No, no, by the hair of my chiny chin chin."');
  });

  it("removes invisible characters and markdown escapes", () => {
    expect(all).not.toMatch(/[\u200b\\]/);
    expect(all).toContain("The wolf then answered to that:");
  });

  it("follows links and drops images and footnote marks", () => {
    expect(storyParagraphs("![a picture](x.png)\n\nThe [little pig](/wiki/Pig) ran home.[1]")).toEqual([
      "The little pig ran home.",
    ]);
  });

  it("stops after about 2,500 words", () => {
    const long = Array.from({ length: 200 }, () => "One two three four five six seven eight nine ten, eleven twelve thirteen fourteen fifteen.").join("\n\n");
    const words = storyParagraphs(long).join(" ").split(" ").length;
    expect(words).toBeGreaterThanOrEqual(2500);
    expect(words).toBeLessThan(2600);
  });
});

describe("storyTitle", () => {
  it("keeps the story's own name", () => {
    expect(storyTitle("English Fairy Tales/The Story of the Three Little Pigs - Wikisource, the free online library", "x")).toBe(
      "The Story of the Three Little Pigs",
    );
    expect(storyTitle("The Ugly Duckling | Stories", "x")).toBe("The Ugly Duckling");
  });

  it("falls back to the site name", () => {
    expect(storyTitle("", "example.org")).toBe("example.org");
  });
});
