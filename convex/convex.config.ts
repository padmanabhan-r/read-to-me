import { defineApp } from "convex/server";
import { v } from "convex/values";
import presence from "@convex-dev/presence/convex.config.js";
import rateLimiter from "@convex-dev/rate-limiter/convex.config.js";

const app = defineApp({
  env: {
    // Live speech to text for the reader's voice.
    ASSEMBLYAI_API_KEY: v.string(),
    // Bringing a story in from a link.
    FIRECRAWL_API_KEY: v.optional(v.string()),
  },
});
app.use(presence);
app.use(rateLimiter);
export default app;
