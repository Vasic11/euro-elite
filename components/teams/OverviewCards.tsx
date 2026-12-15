import Link from "next/link";

import { ClubCrest } from "@/components/games/ClubCrest";
import { GameTabLink } from "@/components/games/GameTabs";
import { VenueIcon } from "@/components/players/log/VenueIcon";
import { ProfileCard } from "@/components/players/profile/Overview";
import { StandingsTable } from "@/components/standings/StandingsTable";
import type { ScheduledGame } from "@/lib/stats/aggregate";
import type { StandingRow } from "@/lib/stats/standings";
import {
  CLOSE_MARGIN,
  type PlayedGame,
  type TeamRecords,
  type WinLossRecord,
} from "@/lib/stats/teamView";

import { TeamGameRow } from "./TeamGameRow";

const LINK = "font-display text-base font-semibold text-accent-ink hover:underline";
const wl = (r: WinLossRecord) => `${r.wins}-${r.losses}`;

/** Home, Away, Last 10, Streak and Close games in one strip. */
export function RecordsStrip({ records }: { records: TeamRecords }) {
  const items: { label: string; title: string; value: string; tone?: string }[] = [
    { label: "Home", title: "Record at home", value: wl(records.home) },
    { label: "Away", title: "Record away", value: wl(records.away) },
    {
      label: "Last 10",
      title: "Record in the last 10 games",
      value: wl(records.lastTen),
    },
    {
      label: "Streak",
      title: "Current run of wins or losses",
      value: records.streak ? `${records.streak.result}${records.streak.count}` : "—",
      tone: records.streak
        ? records.streak.result === "W"
          ? "text-win"
          : "text-loss"
        : undefined,
    },
    {
      label: "Close games",
      title: `Record in games decided by ${CLOSE_MARGIN} points or fewer`,
      value: wl(records.close),
    },
  ];
  return (
    <section aria-label="Records" className="rounded-lg bg-paper ring-1 ring-line">
      <dl className="grid grid-cols-3 divide-line max-sm:gap-y-3 max-sm:py-3 sm:grid-cols-5 sm:divide-x">
        {items.map((item) => (
          <div
            key={item.label}
            className="flex flex-col-reverse items-center px-2 text-center sm:py-4"
          >
            <dt className="mt-1 text-xs text-ink-muted">
              <abbr title={item.title} className="no-underline">
                {item.label}
              </abbr>
            </dt>
            <dd
              className={`font-display text-2xl leading-none font-bold tabular-nums sm:text-3xl ${item.tone ?? ""}`}
            >
              {item.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/**
 * The final margin of each of the last games as a bar above (win, green) or
 * below (loss, red) the zero line, with the opponent's crest, round and
 * home/away under it. Every bar opens the game, like the player's Form.
 */
export function MarginChart({ games }: { games: PlayedGame[] }) {
  if (games.length === 0) return null;
  const max = Math.max(5, ...games.map((g) => Math.abs(g.margin)));
  const wins = games.filter((g) => g.won).length;
  const total = games.reduce((n, g) => n + g.margin, 0);

  return (
    <ProfileCard
      id="margin-heading"
      title="Point difference"
      aside={
        <p className="text-sm text-ink-muted">
          Last {games.length}: {wins}-{games.length - wins},{" "}
          <span className="font-semibold text-ink tabular-nums">
            {total > 0 ? "+" : ""}
            {total}
          </span>
        </p>
      }
    >
      <div>
        {/* Two halves around the zero line; numbers outside the bars. */}
        <div className="relative my-5 h-40">
          <span
            aria-hidden
            className="absolute inset-x-0 top-1/2 border-t border-ink-faint"
          />
          <ol className="absolute inset-0 flex justify-around gap-0.5 sm:gap-1">
            {games.map((g, i) => {
              const h = (Math.abs(g.margin) / max) * 50;
              const vs = `${g.isHome ? "vs" : "at"} ${g.opponent.shortName}`;
              const result = `${g.won ? "Won" : "Lost"} ${g.teamScore}–${g.opponentScore}`;
              const align =
                i === 0
                  ? "left-0"
                  : i === games.length - 1
                    ? "right-0"
                    : "left-1/2 -translate-x-1/2";
              return (
                <li key={g.game.gameCode} className="relative flex-1">
                  <Link
                    href={`/games/${g.game.gameCode}`}
                    aria-label={`Round ${g.game.round}, ${vs}: ${result}, ${g.margin > 0 ? "+" : ""}${g.margin}. Open game`}
                    className="group/bar absolute inset-0 rounded-sm hover:bg-canvas"
                  >
                    <span
                      aria-hidden
                      className={`absolute left-1/2 w-3 -translate-x-1/2 sm:w-4 ${
                        g.won
                          ? "bottom-1/2 rounded-t-[3px] bg-win"
                          : "top-1/2 rounded-b-[3px] bg-loss"
                      }`}
                      style={{ height: `max(2px, ${h}%)` }}
                    />
                    <span
                      aria-hidden
                      className="absolute left-1/2 -translate-x-1/2 font-display text-xs font-semibold tabular-nums sm:text-sm"
                      style={
                        g.won
                          ? { bottom: `calc(50% + ${h}% + 2px)` }
                          : { top: `calc(50% + ${h}% + 2px)` }
                      }
                    >
                      {g.margin > 0 ? "+" : ""}
                      {g.margin}
                    </span>
                    <span
                      aria-hidden
                      className={`pointer-events-none absolute bottom-[calc(100%+6px)] z-20 hidden w-max max-w-44 rounded-md bg-ink px-2.5 py-1.5 text-xs text-paper shadow-lg group-hover/bar:block group-focus-visible/bar:block ${align}`}
                    >
                      <span className="block text-[11px] text-paper/60">
                        Round {g.game.round}
                      </span>
                      <span className="flex items-center gap-1 font-semibold">
                        <VenueIcon home={g.isHome} className="text-paper/70!" />
                        {vs}
                      </span>
                      <span className="block text-paper/80 tabular-nums">{result}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>
        <ol
          aria-hidden
          className="flex justify-around gap-0.5 border-t border-line pt-1.5 sm:gap-1"
        >
          {games.map((g) => (
            <li
              key={g.game.gameCode}
              className="flex min-w-0 flex-1 flex-col items-center gap-0.5 text-[10px] leading-tight text-ink-muted sm:text-[11px]"
            >
              <ClubCrest team={g.opponent} className="size-4" width={40} />R{g.game.round}
              <VenueIcon home={g.isHome} className="[&_svg]:size-2.5" />
            </li>
          ))}
        </ol>
      </div>
    </ProfileCard>
  );
}

/** The next three games: opponent (with place in the table), day and time. */
export function NextGames({
  games,
  teamCode,
  ranks,
}: {
  games: ScheduledGame[];
  teamCode: string;
  ranks: Map<string, number>;
}) {
  if (games.length === 0) return null;
  return (
    <ProfileCard
      id="next-games-heading"
      title={`Next ${games.length} ${games.length === 1 ? "game" : "games"}`}
      aside={
        <GameTabLink tab="games" className={LINK}>
          Schedule →
        </GameTabLink>
      }
    >
      <ul className="divide-y divide-line">
        {games.map((g) => (
          <TeamGameRow key={g.gameCode} game={g} teamCode={teamCode} ranks={ranks} />
        ))}
      </ul>
    </ProfileCard>
  );
}

/** Two places above and below the club in the table, the club marked. */
export function StandingsSnippet({
  rows,
  offset,
  teamCode,
}: {
  rows: StandingRow[];
  offset: number;
  teamCode: string;
}) {
  if (rows.length === 0) return null;
  return (
    <ProfileCard
      id="standings-snippet-heading"
      title="Standings"
      aside={
        <GameTabLink tab="standings" className={LINK}>
          Full table →
        </GameTabLink>
      }
    >
      <StandingsTable rows={rows} offset={offset} highlight={teamCode} compact />
    </ProfileCard>
  );
}
