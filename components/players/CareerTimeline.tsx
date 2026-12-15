import Link from "next/link";

import { ClubCrest } from "@/components/games/ClubCrest";
import { type CareerStint, formatStintDate } from "@/lib/stats/career";

/** "12 Aug 2026 – 16 Nov 2026", or "Since 16 Nov 2026" for the current club. */
function period({ from, to, current }: CareerStint): string {
  const start = from === null ? null : formatStintDate(from);
  if (current) return start ? `Since ${start}` : "Current club";
  return `${start ?? "Start of season"} – ${to === null ? "unknown" : formatStintDate(to)}`;
}

/**
 * Klubovi igrača ove sezone, od prvog do sadašnjeg, jedan ispod drugog i
 * povezani narandžastom linijom transfera (`careerStints`). Bez transfera
 * samo sadašnji klub. Stoji u uskoj desnoj koloni Overview-a i u Info tabu.
 */
export function CareerTimeline({
  career,
  headingId,
}: {
  career: CareerStint[];
  /** The page shows it twice (Overview and Info): each needs its own id. */
  headingId: string;
}) {
  return (
    <section
      aria-labelledby={headingId}
      className="space-y-5 rounded-lg bg-paper p-5 ring-1 ring-line sm:p-6"
    >
      <h2
        id={headingId}
        className="font-display text-2xl leading-none font-extrabold uppercase"
      >
        {career.length > 1 ? "Clubs this season" : "Club this season"}
      </h2>

      <ol className="flex flex-col gap-5">
        {career.map((stint, i) => (
          <li
            key={`${stint.club.code}-${stint.from ?? i}`}
            className="relative flex items-center gap-4"
          >
            {/* Transfer line down to the next club. */}
            {i < career.length - 1 && (
              <span
                aria-hidden
                className="absolute top-12 -bottom-5 left-6 w-0.5 -translate-x-1/2 bg-accent"
              />
            )}

            <span
              className={`relative flex size-12 shrink-0 items-center justify-center rounded-full bg-paper ${
                stint.current ? "ring-2 ring-accent" : "ring-1 ring-line"
              }`}
            >
              {stint.club.crestUrl ? (
                <ClubCrest team={stint.club} width={64} className="size-8" />
              ) : (
                <span className="font-display font-bold">{stint.club.code}</span>
              )}
            </span>

            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <Link
                  href={`/teams/${stint.club.code.toLowerCase()}`}
                  className="font-display text-lg leading-tight font-bold hover:text-accent-ink hover:underline"
                >
                  {stint.club.shortName}
                </Link>
                {stint.current && career.length > 1 && (
                  <span className="rounded bg-accent-soft px-1.5 py-0.5 font-display text-sm leading-none font-bold text-accent-ink">
                    Current
                  </span>
                )}
              </p>
              <p className="mt-0.5 text-sm text-ink-muted">{period(stint)}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
