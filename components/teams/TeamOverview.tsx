import Link from "next/link";

import { ClubCrest } from "@/components/games/ClubCrest";
import { GameTabLink } from "@/components/games/GameTabs";
import { avatarSizes, PlayerAvatar } from "@/components/players/PlayerAvatar";
import { NextGame, ProfileCard } from "@/components/players/profile/Overview";
import type { ScheduledGame } from "@/lib/stats/aggregate";
import { formatStintDate } from "@/lib/stats/career";
import type { StandingRow } from "@/lib/stats/standings";
import type {
  ClubLeader,
  ClubTransfers,
  PlayedGame,
  TeamRecords,
  TeamStatLine,
  Transfer,
} from "@/lib/stats/teamView";

import { ClubRankBar, ClubRankLabel } from "./ClubRankBar";
import { MarginChart, NextGames, RecordsStrip, StandingsSnippet } from "./OverviewCards";
import { formatTeamStat } from "./statFormat";
import { TeamGameRow } from "./TeamGameRow";

/** Short labels, so each of the four fits one line. */
const SEASON_LABELS: Record<string, string> = {
  points: "Points",
  pointsAllowed: "Allowed",
  pointDiff: "Difference",
  pir: "PIR",
};

const LINK = "font-display text-base font-semibold text-accent-ink hover:underline";

/**
 * The Overview tab. Phone: one column in reading order (next game, records,
 * last games, point difference, leaders, season, next 3, standings,
 * transfers). From `lg` the records strip spans the page and two columns of
 * about the same height follow; the column wrappers are `contents` below it,
 * so `order-*` decides there.
 */
export function TeamOverview({
  teamCode,
  nextGame,
  results,
  upcoming,
  ranks,
  records,
  margins,
  leaders,
  season,
  standings,
  transfers,
  playerCodes,
}: {
  teamCode: string;
  nextGame?: ScheduledGame;
  /** Played games, newest first. */
  results: ScheduledGame[];
  /** Games to play, soonest first. */
  upcoming: ScheduledGame[];
  ranks: Map<string, number>;
  records: TeamRecords;
  /** The last games with their margins, oldest first. */
  margins: PlayedGame[];
  leaders: ClubLeader[];
  /** The General section per game: four lines with league ranks. */
  season: TeamStatLine[];
  /** The table around the club. */
  standings: { offset: number; rows: StandingRow[] };
  transfers: ClubTransfers;
  /** Players with a profile page (active somewhere): only they are links. */
  playerCodes: ReadonlySet<string>;
}) {
  const recent = results.slice(0, 5);
  const hasTransfers = transfers.arrivals.length + transfers.departures.length > 0;

  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-12 lg:items-start">
      {nextGame && (
        <div className="order-1 lg:hidden">
          <NextGame game={nextGame} teamCode={teamCode} />
        </div>
      )}
      {results.length > 0 && (
        <div className="order-2 lg:order-first lg:col-span-12">
          <RecordsStrip records={records} />
        </div>
      )}

      <div className="contents lg:col-span-7 lg:block lg:space-y-6">
        <div className="order-3">
          <ProfileCard
            id="last-games-heading"
            title={recent.length ? `Last ${recent.length} games` : "Last games"}
            aside={
              <GameTabLink tab="games" className={LINK}>
                All games →
              </GameTabLink>
            }
          >
            {recent.length === 0 ? (
              <p className="text-sm text-ink-muted">No games played yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {recent.map((g) => (
                  <TeamGameRow
                    key={g.gameCode}
                    game={g}
                    teamCode={teamCode}
                    ranks={ranks}
                  />
                ))}
              </ul>
            )}
          </ProfileCard>
        </div>
        {margins.length > 0 && (
          <div className="order-4">
            <MarginChart games={margins} />
          </div>
        )}
        <div className="order-8">
          <StandingsSnippet
            rows={standings.rows}
            offset={standings.offset}
            teamCode={teamCode}
          />
        </div>
      </div>

      <div className="contents lg:col-span-5 lg:block lg:space-y-6">
        <div className="order-5">
          <LeadersCard leaders={leaders} teamCode={teamCode} />
        </div>
        <div className="order-6">
          <SeasonCard lines={season} />
        </div>
        {upcoming.length > 0 && (
          <div className="order-7">
            <NextGames games={upcoming.slice(0, 3)} teamCode={teamCode} ranks={ranks} />
          </div>
        )}
        {hasTransfers && (
          <div className="order-9">
            <TransfersCard transfers={transfers} playerCodes={playerCodes} />
          </div>
        )}
      </div>
    </div>
  );
}

function LeadersCard({ leaders, teamCode }: { leaders: ClubLeader[]; teamCode: string }) {
  return (
    <ProfileCard
      id="leaders-heading"
      title="Team leaders"
      aside={<p className="text-sm text-ink-muted">Per game</p>}
    >
      {leaders.length === 0 ? (
        <p className="text-sm text-ink-muted">Leaders appear after the first game.</p>
      ) : (
        <ul className="divide-y divide-line">
          {leaders.map((l) => (
            <li key={l.key}>
              <Link
                href={`/players/${l.player.code}`}
                aria-label={`${l.title} leader: ${l.player.name}, ${l.value.toFixed(1)} per game`}
                className="group -mx-2 flex items-center gap-3 rounded-md px-2 py-2 outline-none hover:bg-canvas focus-visible:ring-2 focus-visible:ring-accent"
              >
                <abbr
                  title={l.title}
                  className="w-9 shrink-0 font-display text-sm font-bold text-ink-muted no-underline"
                >
                  {l.label}
                </abbr>
                <PlayerAvatar
                  imageUrl={l.player.imageUrl}
                  name={l.player.name}
                  teamCode={teamCode}
                  sizeClass="size-11"
                  sizes={avatarSizes(44)}
                />
                <span className="min-w-0 flex-1 truncate font-semibold group-hover:text-accent-ink">
                  {l.player.name}
                </span>
                <span className="shrink-0 font-display text-2xl leading-none font-bold tabular-nums">
                  {l.value.toFixed(1)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </ProfileCard>
  );
}

function SeasonCard({ lines }: { lines: TeamStatLine[] }) {
  return (
    <ProfileCard
      id="season-heading"
      title="Season"
      aside={
        <GameTabLink tab="stats" className={LINK}>
          All stats →
        </GameTabLink>
      }
    >
      <dl className="grid grid-cols-2 gap-x-5 gap-y-5 sm:max-lg:grid-cols-4">
        {lines.map((line, i) => (
          <div key={line.key} className="flex flex-col-reverse gap-1.5">
            <ClubRankBar rank={line.rank} />
            <dt className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
              {SEASON_LABELS[line.key] ?? line.title}
              <ClubRankLabel rank={line.rank} />
            </dt>
            <dd
              className={`font-display text-[1.75rem] leading-none font-bold tabular-nums sm:text-4xl ${
                i === 0 ? "text-accent-ink" : ""
              }`}
            >
              {formatTeamStat(line, "averages").value}
            </dd>
          </div>
        ))}
      </dl>
    </ProfileCard>
  );
}

function TransfersCard({
  transfers,
  playerCodes,
}: {
  transfers: ClubTransfers;
  playerCodes: ReadonlySet<string>;
}) {
  const lists = [
    { title: "Arrivals", word: "from", items: transfers.arrivals },
    { title: "Departures", word: "to", items: transfers.departures },
  ].filter((l) => l.items.length > 0);
  return (
    <ProfileCard id="transfers-heading" title="Transfers this season">
      <div className="space-y-5">
        {lists.map((list) => (
          <div key={list.title}>
            <h3 className="border-b-2 border-accent pb-1 font-display text-lg font-bold uppercase">
              {list.title}
            </h3>
            <ul className="divide-y divide-line">
              {list.items.map((t) => (
                <TransferRow
                  key={`${t.personCode}-${t.date}`}
                  transfer={t}
                  word={list.word}
                  linked={playerCodes.has(t.personCode)}
                />
              ))}
            </ul>
          </div>
        ))}
      </div>
    </ProfileCard>
  );
}

function TransferRow({
  transfer: t,
  word,
  linked,
}: {
  transfer: Transfer;
  word: string;
  linked: boolean;
}) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5 text-sm">
      <span className="flex min-w-0 flex-col gap-0.5">
        {linked ? (
          <Link
            href={`/players/${t.personCode}`}
            className="truncate font-semibold hover:text-accent-ink hover:underline"
          >
            {t.name}
          </Link>
        ) : (
          <span className="truncate font-semibold">{t.name}</span>
        )}
        <span className="flex min-w-0 items-center gap-1.5 text-xs text-ink-muted">
          {word}
          {t.club ? (
            <>
              <ClubCrest team={t.club} className="size-4 shrink-0" width={32} />
              <span className="truncate">{t.club.shortName}</span>
            </>
          ) : (
            <span>a club outside the EuroLeague</span>
          )}
        </span>
      </span>
      <span className="shrink-0 text-xs text-ink-muted tabular-nums">
        {t.date != null ? formatStintDate(t.date) : "—"}
      </span>
    </li>
  );
}
