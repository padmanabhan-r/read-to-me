import { Home } from "./Home";
import { Room } from "./Room";
import { useGrownUp } from "./lib/grownUp";

export default function App() {
  const match = window.location.pathname.match(/^\/r\/([a-z0-9]+)\/?$/);
  const grownUp = useGrownUp();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line">
        <nav className="mx-auto flex h-14 max-w-5xl items-center justify-between px-5">
          <a href="/" className="flex items-center gap-2 text-lg font-extrabold">
            <img src="/book.svg" alt="" className="h-7 w-7" />
            Read To Me
          </a>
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
      <main className="flex grow flex-col">{match ? <Room code={match[1]} /> : <Home />}</main>
    </div>
  );
}
