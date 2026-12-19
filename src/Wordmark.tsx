// "Read To Me", with a small pink heart inside the o.
export function Wordmark({ className }: { className: string }) {
  return (
    <a className={className} href="/" aria-label="Read To Me, home">
      Read T
      <span className="wordmark-o">
        o
        <svg viewBox="0 0 10 9" aria-hidden="true">
          <path d="M5 8.6 1 4.7A2.3 2.3 0 0 1 5 1.9a2.3 2.3 0 0 1 4 2.8Z" fill="var(--color-pink)" />
        </svg>
      </span>
      &nbsp;Me
    </a>
  );
}
