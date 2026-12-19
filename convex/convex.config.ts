import { defineApp } from "convex/server";
import { v } from "convex/values";
import presence from "@convex-dev/presence/convex.config.js";
import rateLimiter from "@convex-dev/rate-limiter/convex.config.js";
import staticHosting from "@convex-dev/static-hosting/convex.config";

// The site is served from the deployment's own URL; any HTTP actions of ours live under /api.
const app = defineApp({
  httpPrefix: "/api",
  env: {
    // Grown-ups sign in with WorkOS AuthKit.
    WORKOS_CLIENT_ID: v.string(),
    // Live speech to text for the reader's voice.
    ASSEMBLYAI_API_KEY: v.string(),
    // Bringing a story in from a link.
    FIRECRAWL_API_KEY: v.optional(v.string()),
  },
});
app.use(presence);
app.use(rateLimiter);
app.use(staticHosting, { httpPrefix: "/" });
export default app;
