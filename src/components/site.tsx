import Link from "next/link";

const NAV = [
  { href: "/", label: "Results" },
  { href: "/adaptive", label: "Test 2" },
  { href: "/cases", label: "Cases" },
  { href: "/memory", label: "Memory" },
  { href: "/method", label: "Method" },
];

export function Header() {
  return (
    <header className="sticky top-0 z-20 print:hidden border-b border-line bg-ink/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3 sm:gap-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2 font-semibold tracking-tight text-text">
          <Mark />
          Kumbuka
        </Link>
        <nav className="-mr-2 ml-auto flex min-w-0 overflow-x-auto">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className="shrink-0 rounded-md px-1 py-1.5 text-xs text-muted hover:bg-panel-2 hover:text-text min-[420px]:px-2 min-[420px]:text-[13px] sm:px-2.5 sm:text-sm"
            >
              {n.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}

/** Four channel dots joining into one: four agents, one memory. */
function Mark() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden>
      <circle cx="5" cy="5" r="3" fill="#338ced" />
      <circle cx="17" cy="5" r="3" fill="#e76624" />
      <circle cx="5" cy="17" r="3" fill="#00a888" />
      <circle cx="17" cy="17" r="3" fill="#d28e05" />
      <circle cx="11" cy="11" r="4" fill="#c4b5fd" />
    </svg>
  );
}

export function Footer() {
  return (
    <footer className="mt-20 border-t border-line print:hidden">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-faint sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          Kumbuka: fraud agents that remember the attacker. An entry to ContextCon (YugabyteDB), built on Meko. All
          customers, numbers and stores are synthetic.
        </p>
        <p className="shrink-0">
          Built by{" "}
          <a href="https://rytrix.co.ke" target="_blank" rel="noopener" className="text-muted hover:text-text">
            Rytrix
          </a>
        </p>
      </div>
    </footer>
  );
}
