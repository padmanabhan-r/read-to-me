import { StrictMode } from "react";
import { Sentry, startErrorReporting } from "./lib/sentry";
import { createRoot } from "react-dom/client";
import { ConvexReactClient } from "convex/react";
import { AuthKitProvider, useAuth } from "@workos-inc/authkit-react";
import { ConvexProviderWithAuthKit } from "@convex-dev/workos";
import "./index.css";
import App from "./App.tsx";

startErrorReporting();

const convex = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL as string);

createRoot(document.getElementById("root")!, {
  onUncaughtError: Sentry.reactErrorHandler(),
  onCaughtError: Sentry.reactErrorHandler(),
  onRecoverableError: Sentry.reactErrorHandler(),
}).render(
  <StrictMode>
    {/* Grown-ups sign in with WorkOS AuthKit; children and grandparents never do. */}
    <AuthKitProvider
      clientId={import.meta.env.VITE_WORKOS_CLIENT_ID as string}
      redirectUri={`${window.location.origin}/callback`}
      // The app is served from its Convex address, not a domain of its own, so AuthKit can't set its session cookie
      // there. This mode keeps the grown-up's session in this browser instead; it is the documented setting for an
      // app without a custom domain. Children and grandparents never sign in.
      devMode
      onRedirectCallback={({ state }) => {
        const back = typeof state?.returnTo === "string" ? state.returnTo : "/";
        window.location.replace(back);
      }}
    >
      <ConvexProviderWithAuthKit client={convex} useAuth={useAuth}>
        <App />
      </ConvexProviderWithAuthKit>
    </AuthKitProvider>
  </StrictMode>,
);
