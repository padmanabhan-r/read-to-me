import * as Sentry from "@sentry/react";

// Errors from families' devices (microphones, speech, the live voice between
// browsers) are reported to Sentry, so problems that only happen at home get
// seen. The address below only lets errors be sent; it is safe to publish.
const DSN = "https://f53b3cd2b6c451f4f12795474bd25246@o4512628133724160.ingest.us.sentry.io/4512628137000963";

export function startErrorReporting() {
  Sentry.init({
    dsn: DSN,
    enabled: import.meta.env.PROD || import.meta.env.VITE_SENTRY_IN_DEV === "1",
    environment: import.meta.env.MODE,
    // No user details, cookies, headers, bodies or query strings (room links
    // carry the room's code): only the error and where it happened.
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
    // Room links are private: report the page without its code.
    beforeSend(event) {
      if (event.request?.url) event.request.url = event.request.url.replace(/\/r\/[a-z0-9]+/, "/r/…");
      return event;
    },
  });
}

// Something went wrong that the person can't fix themselves: record it with
// what part of the app it came from.
export function reportProblem(area: "listening" | "voice" | "reading" | "stories", err: unknown, detail?: string) {
  Sentry.captureException(err instanceof Error ? err : new Error(String(err)), {
    tags: { area },
    extra: detail ? { detail } : undefined,
  });
}

export { Sentry };
