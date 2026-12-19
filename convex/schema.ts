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

  // One reading session: a story, a reader, and whoever listens in.
  rooms: defineTable({
    code: v.string(),
    // A built-in story's id, or an imported story's document id.
    storyId: v.string(),
    readerName: v.string(),
    // Where the reader is: the page, and how many of its words they have read.
    page: v.number(),
    word: v.number(),
  }).index("by_code", ["code"]),

  // A person in a room, known by a key kept in their own browser, so nobody
  // needs an account.
  members: defineTable({
    roomId: v.id("rooms"),
    key: v.string(),
    name: v.string(),
    role,
  })
    .index("by_room_and_key", ["roomId", "key"])
    .index("by_key", ["key"]),

  // Little moments sent from the listener to the reader: a cheer, or a word
  // shown big to help with it.
  nudges: defineTable({
    roomId: v.id("rooms"),
    from: v.string(),
    kind: v.union(v.literal("cheer"), v.literal("word")),
    text: v.string(),
  }).index("by_room", ["roomId"]),
});
