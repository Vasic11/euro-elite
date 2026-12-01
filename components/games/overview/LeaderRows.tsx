import Link from "next/link";

import { splitName } from "@/lib/euroleague/format";

export type LeaderCell = {
  name: string;
  /** Profile link, or null for a player without a profile page. */
  href: string | null;
  value: number;
  valueText: string;
};

export type LeaderRow = {
  label: string;
  home: LeaderCell | null;
  away: LeaderCell | null;
};

/**
 * Lideri dva tima, red po kategoriji: domaćin levo, kategorija u sredini,
 * gost desno. Veća vrednost je crna, manja siva.
 */
export function LeaderRows({ rows }: { rows: LeaderRow[] }) {
  return (
    <ul className="divide-y divide-line">
      {rows.map((row) => {
        const h = row.home?.value ?? -Infinity;
        const a = row.away?.value ?? -Infinity;
        return (
          <li
            key={row.label}
            className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 py-3 sm:gap-6"
          >
            <Cell cell={row.home} lead={h >= a} align="left" />
            <span className="w-20 text-center text-xs font-semibold tracking-wide text-ink-muted uppercase sm:w-24">
              {row.label}
            </span>
            <Cell cell={row.away} lead={a >= h} align="right" />
          </li>
        );
      })}
    </ul>
  );
}

function Cell({
  cell,
  lead,
  align,
}: {
  cell: LeaderCell | null;
  lead: boolean;
  align: "left" | "right";
}) {
  if (!cell) {
    return <span className={align === "right" ? "text-right" : ""}>—</span>;
  }
  const { first, last } = splitName(cell.name);
  const name = (
    <>
      <span className="sm:hidden">{first ? `${first[0]}. ${last}` : last}</span>
      <span className="hidden sm:inline">{cell.name}</span>
    </>
  );
  return (
    <div
      className={`flex min-w-0 flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-3 ${
        align === "right" ? "items-end text-right sm:flex-row-reverse" : "items-start"
      }`}
    >
      <span
        className={`shrink-0 font-display text-3xl leading-none font-extrabold tabular-nums sm:w-14 ${
          align === "right" ? "sm:text-right" : ""
        } ${lead ? "text-ink" : "text-ink-faint"}`}
      >
        {cell.valueText}
      </span>
      {cell.href ? (
        <Link
          href={cell.href}
          className="max-w-full min-w-0 truncate font-semibold hover:text-accent-ink hover:underline"
        >
          {name}
        </Link>
      ) : (
        <span className="max-w-full min-w-0 truncate font-semibold">{name}</span>
      )}
    </div>
  );
}
