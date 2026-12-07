import Link from "next/link";

import { Logo } from "./Logo";

/** On every page: who made this and where the data comes from. */
export function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-8 text-sm text-ink-muted sm:flex-row sm:items-start sm:gap-4 sm:px-8">
        <Logo className="h-6 w-6 shrink-0" />
        <p className="max-w-2xl">
          EuroElite is an unofficial fan project and is not affiliated with or endorsed by
          Euroleague Basketball. Data comes from the public EuroLeague API.{" "}
          <Link
            href="/more"
            className="font-semibold text-ink underline-offset-4 hover:text-accent-ink hover:underline"
          >
            About the project
          </Link>
        </p>
      </div>
    </footer>
  );
}
