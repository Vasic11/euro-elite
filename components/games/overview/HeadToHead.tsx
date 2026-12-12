import Link from "next/link";

import type { GameDetail } from "@/lib/data/types";
import { clubColor } from "@/lib/euroleague/clubColors";
import { seasonLabel } from "@/lib/euroleague/config";
import { formatDayMonth } from "@/lib/euroleague/format";
import type { TeamSummary } from "@/lib/euroleague/types";
import type { ScheduledGame } from "@/lib/stats/aggregate";
import { type HeadToHead as H2H, type Meeting, phaseLabel } from "@/lib/stats/h2h";

import { ClubCrest } from "../ClubCrest";
import { GameTabLink } from "../GameTabs";
import { MatchRow } from "../MatchRow";
import { ScoreBoxes } from "../ScoreBoxes";
import { Card } from "./parts";

/** The first season the history has (the API has no games before it). */
const RECORDS_SINCE = seasonLabel("E2000");

/**
 * Head to head tab: this season's games between the two clubs (played and
 * still to come, the same rows as the games pages, each a link), the
 * all-time record (since 2000-01, this season included) and the last
 * meetings of earlier seasons, which have no page on the site. The game on
 * the page is never counted. Empty sections are left out.
 */
export function HeadToHead({
  game,
  h2h,
  seasonGames,
}: {
  game: GameDetail;
  h2h: H2H;
  /** The other games of the pair this season (`seasonMeetings`), by date. */
  seasonGames: ScheduledGame[];
}) {
  const teams = new Map<string, TeamSummary>([
    [game.home.team.code, game.home.team],
    [game.away.team.code, game.away.team],
  ]);
  // Every meeting is between these two clubs; the fallback is only a guard.
  const team = (code: string): TeamSummary =>
    teams.get(code) ?? { code, name: code, shortName: code, crestUrl: null };
  const earlier = h2h.recent.filter((m) => !m.thisSeason);

  return (
    <div className="space-y-6">
      {seasonGames.length > 0 && (
        <Card title="This season">
          <ul className="-mx-5 divide-y divide-line overflow-hidden border-y border-line sm:mx-0 sm:max-w-xl sm:rounded-lg sm:border-0 sm:ring-1 sm:ring-line">
            {seasonGames.map((g) => (
              <li key={g.gameCode}>
                <MatchRow game={g} showDate />
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card title="All-time">
        {h2h.total === 0 ? (
          <p className="text-ink-muted">
            No other EuroLeague meeting on record (results since {RECORDS_SINCE}).
          </p>
        ) : (
          <Record h2h={h2h} home={game.home.team} away={game.away.team} />
        )}
      </Card>

      {earlier.length > 0 && (
        <Card title="Last meetings">
          <ul className="space-y-1">
            {earlier.map((m) => (
              <li key={`${m.season}-${m.gameCode}`}>
                <MeetingRow meeting={m} team={team} />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

/** "Real Madrid 22 — 18 Barcelona", a bar split by wins, and how many games. */
function Record({ h2h, home, away }: { h2h: H2H; home: TeamSummary; away: TeamSummary }) {
  const homeWins = h2h.home.wins;
  const awayWins = h2h.away.wins;
  const homeShare = (homeWins / h2h.total) * 100;
  // The club with more wins in full ink, the other muted; both in ink on a tie.
  const tone = (wins: number, other: number) =>
    wins < other ? "text-ink-muted" : "text-ink";

  return (
    <div className="mx-auto max-w-3xl space-y-2">
      <p className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
        <RecordClub team={home} align="right" />
        <span className="font-display text-4xl leading-none font-extrabold tabular-nums sm:text-5xl">
          <span className={tone(homeWins, awayWins)}>{homeWins}</span>
          <span className="px-2 text-ink-faint sm:px-3">–</span>
          <span className={tone(awayWins, homeWins)}>{awayWins}</span>
        </span>
        <RecordClub team={away} align="left" />
      </p>
      {/* A small gap between the two parts keeps them apart when both clubs are black. */}
      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {homeWins > 0 && (
          <div
            className="rounded-l-full"
            style={{ width: `${homeShare}%`, backgroundColor: clubColor(home.code) }}
          />
        )}
        {awayWins > 0 && (
          <div
            className="flex-1 rounded-r-full"
            style={{ backgroundColor: clubColor(away.code) }}
          />
        )}
      </div>
      <p className="text-center text-sm text-ink-muted">
        {h2h.total} EuroLeague {h2h.total === 1 ? "game" : "games"}
        {h2h.firstSeason && ` since ${seasonLabel(h2h.firstSeason)}`}
      </p>
    </div>
  );
}

/** Crest (with alt text) and name, crest toward the score; the code on phones. */
function RecordClub({ team, align }: { team: TeamSummary; align: "left" | "right" }) {
  return (
    <span
      className={`flex min-w-0 items-center gap-2.5 ${
        align === "right" ? "flex-row-reverse text-right" : "text-left"
      }`}
    >
      <ClubCrest team={team} labelled />
      <span className="truncate font-display text-lg font-bold uppercase sm:text-xl">
        <span className="sm:hidden">{team.code}</span>
        <span className="hidden sm:inline">{team.shortName}</span>
      </span>
    </span>
  );
}

/**
 * The head-to-head in one row for the Overview / Preview tab: both crests
 * around the record and the last meeting. The whole row opens the Head to
 * head tab (same page, `#h2h`).
 */
export function HeadToHeadSummary({ game, h2h }: { game: GameDetail; h2h: H2H }) {
  const home = game.home.team;
  const away = game.away.team;
  const last = h2h.recent[0];
  const club = (code: string) => (code === home.code ? home : away);

  return (
    <GameTabLink
      tab="h2h"
      className="group flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg bg-paper px-5 py-4 ring-1 ring-line transition-[box-shadow] duration-200 outline-none hover:shadow-[0_6px_18px_-10px_rgb(0_0_0/0.35)] hover:ring-ink/20 focus-visible:ring-2 focus-visible:ring-accent motion-reduce:transition-none sm:px-8"
    >
      <span className="font-display text-2xl leading-none font-extrabold uppercase">
        Head to head
      </span>
      <span className="flex items-center gap-2.5">
        <ClubCrest team={home} labelled />
        <span className="font-display text-2xl leading-none font-extrabold tabular-nums">
          {h2h.home.wins}–{h2h.away.wins}
        </span>
        <ClubCrest team={away} labelled />
      </span>
      {/* min width: in a narrow column the text wraps under the record */}
      <span className="min-w-[14rem] flex-1 text-sm text-ink-muted">
        {last ? (
          <>
            Last meeting:{" "}
            <span className="font-medium text-ink">
              <span className="sm:hidden">
                {last.home} {last.homeScore}–{last.awayScore} {last.away}
              </span>
              <span className="hidden sm:inline">
                {club(last.home).shortName} {last.homeScore}–{last.awayScore}{" "}
                {club(last.away).shortName}
              </span>
            </span>
            , {seasonLabel(last.season)} · {formatDayMonth(last.date)}
          </>
        ) : (
          `No other EuroLeague meeting on record (since ${RECORDS_SINCE})`
        )}
      </span>
      <span className="text-sm font-semibold whitespace-nowrap text-accent-ink">
        All meetings <span aria-hidden>→</span>
      </span>
    </GameTabLink>
  );
}

/**
 * One meeting, the result shown as in the schedule (`GameRow`): crest and
 * name on both sides (home left), the score in two boxes. Season, phase and
 * date small, in the same row on desktop and under the result below `lg`.
 * Club codes instead of names on phones, so no row scrolls sideways. A link
 * (with hover) only for this season's games.
 */
function MeetingRow({
  meeting: m,
  team,
}: {
  meeting: Meeting;
  team: (code: string) => TeamSummary;
}) {
  const home = team(m.home);
  const away = team(m.away);
  const content = (
    <>
      <MeetingClub team={home} align="right" />
      <ScoreBoxes home={m.homeScore} away={m.awayScore} />
      <MeetingClub team={away} align="left" />
      <span className="col-span-3 text-center text-xs text-ink-muted lg:col-span-1 lg:text-right">
        {seasonLabel(m.season)} · {phaseLabel(m.phase, m.stage)} ·{" "}
        {formatDayMonth(m.date)}
      </span>
    </>
  );
  // Fixed last column on desktop, so the score boxes line up row under row.
  const layout =
    "grid grid-cols-[1fr_auto_1fr] items-center gap-x-3 gap-y-1.5 rounded-lg px-2 py-2 lg:grid-cols-[1fr_auto_1fr_17rem] lg:gap-x-4";

  return m.thisSeason ? (
    <Link
      href={`/games/${m.gameCode}`}
      aria-label={`${home.name} ${m.homeScore}, ${away.name} ${m.awayScore}: game details`}
      className={`${layout} outline-none hover:bg-canvas focus-visible:ring-2 focus-visible:ring-accent`}
    >
      {content}
    </Link>
  ) : (
    <div className={layout}>{content}</div>
  );
}

/** Crest and name, toward the score: the code on phones, the short name from `sm`. */
function MeetingClub({ team, align }: { team: TeamSummary; align: "left" | "right" }) {
  return (
    <span
      className={`flex min-w-0 items-center gap-2 font-medium ${
        align === "right" ? "flex-row-reverse text-right" : "text-left"
      }`}
    >
      <ClubCrest team={team} />
      <span className="truncate">
        <span className="sm:hidden">{team.code}</span>
        <span className="hidden sm:inline">{team.shortName}</span>
      </span>
    </span>
  );
}
