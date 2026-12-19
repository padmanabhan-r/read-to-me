import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const role = v.union(v.literal("reader"), v.literal("listener"));

export default defineSchema({
  // Stories brought in from a link. The built-in ones live in stories.ts.
  stories: defineTable({
    title: v.string(),
    source: v.string(),
    pages: v.array(v.string()),
  }),

  // A family's reading room: one standing link with a bookshelf, the book open
  // right now (if any), and whoever listens in.
  rooms: defineTable({
    code: v.string(),
    readerName: v.string(),
    // The grown-up who made the room, as WorkOS knows them.
    // Rooms made before grown-ups signed in have no owner; nobody can manage them.
    ownerId: v.optional(v.string()),
    // A built-in story's id, or an imported story's document id. Empty while
    // the family is choosing from the shelf.
    storyId: v.optional(v.string()),
    // The reading in progress or just finished, for the progress card.
    readingId: v.optional(v.id("readings")),
    // Where the reader is: the page, and how many of its words they have read.
    page: v.number(),
    word: v.number(),
    lastActive: v.optional(v.number()),
  })
    .index("by_code", ["code"])
    .index("by_lastActive", ["lastActive"])
    .index("by_ownerId", ["ownerId"]),

  // A person in a room, known by a key kept in their own browser, so nobody
  // needs an account.
  members: defineTable({
    roomId: v.id("rooms"),
    key: v.string(),
    name: v.string(),
    role,
    // Wants to talk: their microphone is on for the live voice between devices.
    voice: v.optional(v.boolean()),
  })
    .index("by_room_and_key", ["roomId", "key"])
    .index("by_key", ["key"]),

  // Stories the family has brought in, kept on their shelf for next time.
  shelf: defineTable({
    roomId: v.id("rooms"),
    storyId: v.id("stories"),
    title: v.string(),
    pages: v.number(),
    addedBy: v.string(),
  }).index("by_room", ["roomId"]),

  // One time through a story, for the progress card. Words and timings only,
  // never audio.
  readings: defineTable({
    roomId: v.id("rooms"),
    storyId: v.string(),
    title: v.string(),
    readerName: v.string(),
    wordsTotal: v.number(),
    wordsRead: v.number(),
    readingMs: v.number(),
    // Words a listener showed big, and words the reader paused a long time on.
    helpWords: v.array(v.string()),
    tricky: v.array(v.string()),
    finished: v.boolean(),
    endedAt: v.optional(v.number()),
  }).index("by_room", ["roomId"]),

  // Little moments sent from the listener to the reader: a cheer, or a word
  // shown big to help with it.
  nudges: defineTable({
    roomId: v.id("rooms"),
    from: v.string(),
    kind: v.union(v.literal("cheer"), v.literal("word")),
    text: v.string(),
  }).index("by_room", ["roomId"]),

  // Messages that set up the live voice between two browsers (offers, answers
  // and network candidates). The voice itself never passes through here.
  signals: defineTable({
    roomId: v.id("rooms"),
    from: v.id("members"),
    to: v.id("members"),
    data: v.string(),
  }).index("by_to", ["to"]),
});
