import { Home } from "./Home";
import { Room } from "./Room";
import { useGrownUp } from "./lib/grownUp";
import { Wordmark } from "./Wordmark";
import { rememberedRooms } from "./lib/memberKey";

// Opened from a phone's home screen (the manifest starts at /?app): go straight back to the last reading room this
// phone was in, so a grandparent lands in the room, not on the home page. Without one, show the home page.
if (window.location.pathname === "/" && new URLSearchParams(window.location.search).has("app")) {
  const last = rememberedRooms()[0];
  if (last) window.location.replace(`/r/${last.code}`);
  else window.history.replaceState(null, "", "/");
}

export default function App() {
  const match = window.location.pathname.match(/^\/r\/([a-z0-9]+)\/?$/);
  const grownUp = useGrownUp();
  // The home page is one open book and carries its own wordmark and sign-in.
  if (!match) return <Home />;
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b-2 border-pink/70">
        <nav className="mx-auto flex h-14 max-w-5xl items-center justify-between px-5">
          <Wordmark className="wordmark text-[28px] font-bold" />
          {!grownUp.loading &&
            (grownUp.signedIn ? (
              <button className="font-semibold text-soft underline" onClick={() => void grownUp.signOut()}>
                Sign out
              </button>
            ) : (
              <button className="font-semibold underline" onClick={grownUp.signIn}>
                Grown-ups: sign in
              </button>
            ))}
        </nav>
      </header>
      <main className="flex grow flex-col"><Room code={match[1]} /></main>
    </div>
  );
}
