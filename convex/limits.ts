import { HOUR, MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { components } from "./_generated/api";

// Every metered call behind the public demo is limited per room and across
// the whole app, so the free tiers last however many people try it.
export const limits = new RateLimiter(components.rateLimiter, {
  // A reading session opens a speech stream per page or so.
  voicePerRoom: { kind: "token bucket", rate: 60, period: HOUR, capacity: 20 },
  voiceGlobal: { kind: "fixed window", rate: 600, period: HOUR },
  // Bringing in a story from a link.
  importPerVisitor: { kind: "token bucket", rate: 5, period: HOUR, capacity: 3 },
  importGlobal: { kind: "fixed window", rate: 60, period: HOUR },
  // Opening rooms, and cheers from the listener.
  roomsGlobal: { kind: "fixed window", rate: 300, period: HOUR },
  nudgePerRoom: { kind: "token bucket", rate: 30, period: MINUTE, capacity: 10 },
});
