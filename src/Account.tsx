import { useEffect, useRef } from "react";
import { useGrownUp } from "./lib/grownUp";

// Top right of every screen: "Grown-ups: sign in", or, once signed in, who it is (photo or initial, and first name).
// Tapping it opens a small panel with the account's email and a way to sign out.
export function Account({ className = "" }: { className?: string }) {
  const grownUp = useGrownUp();
  const box = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    // close the panel on a tap anywhere else
    const close = (e: PointerEvent) => {
      if (box.current?.open && !box.current.contains(e.target as Node)) box.current.open = false;
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  if (grownUp.loading) return null;
  if (!grownUp.signedIn)
    return (
      <button className={`account-link ${className}`} onClick={grownUp.signIn}>
        Grown-ups: sign in
      </button>
    );
  const initial = (grownUp.name || "?").slice(0, 1).toUpperCase();
  return (
    <details ref={box} className={`account ${className}`}>
      <summary aria-label={`Signed in as ${grownUp.name}. Account`}>
        {grownUp.picture ? (
          <img className="account-face" src={grownUp.picture} alt="" referrerPolicy="no-referrer" />
        ) : (
          <span className="account-face" aria-hidden="true">{initial}</span>
        )}
        <span className="account-name">{grownUp.name}</span>
      </summary>
      <div className="account-panel">
        <p className="account-who">Signed in as</p>
        <p className="account-email">{grownUp.email || grownUp.name}</p>
        <button className="account-out" onClick={() => void grownUp.signOut()}>
          Sign out
        </button>
      </div>
    </details>
  );
}
