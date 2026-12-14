import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { type GameTab, GameTabs } from "@/components/games/GameTabs";
import { CareerTimeline } from "@/components/players/CareerTimeline";
import { FormSection } from "@/components/players/form/FormSection";
import { GameLog } from "@/components/players/log/GameLog";
import {
  LastGame,
  NextGame,
  PirThroughSeason,
  ProfileCard,
  RecentGames,
  SeasonNumbers,
  Shooting,
} from "@/components/players/profile/Overview";
import { PlayerHeader } from "@/components/players/profile/PlayerHeader";
import {
  type ClubItem,
  SplitsTable,
  StatsTab,
} from "@/components/players/stats/StatsTab";
import { BackButton, BackIcon } from "@/components/ui/BackButton";
import { getPlayerGames } from "@/lib/data/games";
import { getPlayer, getPlayerCareer, getPlayers } from "@/lib/data/players";
import { isPreviewBuild, previewSample } from "@/lib/data/previewSample";
import { getSeason } from "@/lib/data/season";
import { getStandings } from "@/lib/data/standings";
import type { RosterEntry } from "@/lib/data/types";
import { SEASON_LABEL } from "@/lib/euroleague/config";
import { ageFrom, POSITION_LABEL } from "@/lib/euroleague/format";
import type { GameLogEntry, Player } from "@/lib/euroleague/types";
import type { ScheduledGame } from "@/lib/stats/aggregate";
import {
  gameLogFromGames,
  type PlayerGameLine,
  seasonRows,
  statRow,
} from "@/lib/stats/boxScore";
import { type CareerStint, formatStintDate } from "@/lib/stats/career";
import { computeForm, DEFAULT_FORM_WINDOW } from "@/lib/stats/form";
import { roundSlots } from "@/lib/stats/formRounds";
import { teamGames } from "@/lib/stats/standings";
import {
  per36,
  playedGames,
  playerSplits,
  seasonRanks,
  TOP_CLUBS,
} from "@/lib/stats/playerView";

type Props = { params: Promise<{ code: string }> };

/**
 * Profili svih igrača se prave unapred, pri build-u (ISR): posetilac dobija gotovu
 * stranicu odmah, a podaci se osvežavaju u pozadini. Igrač koji se pojavi kasnije
 * (novi transfer) dobija stranicu pri prvoj poseti.
 * Preview build pravi samo uzorak (`previewSample`): svaki build piše keš po
 * igraču, a ostali profili se i tamo renderuju pri prvoj poseti.
 */
export async function generateStaticParams() {
  const codes = (await getPlayers()).map((p) => p.code);
  return (isPreviewBuild() ? previewSample(codes) : codes).map((code) => ({ code }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const player = await getPlayer((await params).code);
  return player
    ? {
        title: player.name,
        description: `${player.name}, ${player.team.name}: season stats, game log and current form.`,
      }
    : { title: "Player not found" };
}

/**
 * Profil igrača: /players/[code]. Tabovi Overview, Game log (#log), Stats
 * (#stats) i Info (#info): svi paneli se renderuju ovde, na serveru, u istu
 * statičnu stranicu; `GameTabs` samo bira vidljiv. Stranica čita samo dva keš
 * unosa: sezonu (`getSeason`, deli ga sa `getPlayer`) i utakmice igrača
 * (`getPlayerGames`); React `cache` deli svako čitanje u jednom renderu.
 */
export default async function PlayerPage({ params }: Props) {
  const { code } = await params;
  const [player, career, season] = await Promise.all([
    getPlayer(code),
    getPlayerCareer(code),
    getSeason(),
  ]);
  if (!player) notFound(); // prikazuje app/not-found.tsx

  let games: PlayerGameLine[] | null;
  try {
    games = await getPlayerGames(code);
  } catch {
    // The per-player entry failing should not take the whole profile down.
    games = null;
  }

  const roster = season.roster.filter((e) => e.personCode === code);
  // The current club's next game, from the schedule already in the season entry.
  const next = teamGames(player.team.code, season.schedule).upcoming[0];
  const log = games ? gameLogFromGames(games) : [];
  // The header's form mark: the Form card's default window.
  const form = player.averages
    ? computeForm(
        log.map((g) => g.pir),
        DEFAULT_FORM_WINDOW,
        player.averages.pir,
      )
    : null;
  const clubs = career.length > 1 ? career : [currentStint(player, roster)];
  const info = <InfoTab player={player} clubs={clubs} />;

  const tabs: GameTab[] = [];
  if (!player.averages) {
    tabs.push({
      id: "overview",
      label: "Overview",
      panel: (
        <>
          <Message>
            No games played this season yet. Stats appear after his first game.
          </Message>
          <CareerTimeline career={clubs} headingId="overview-clubs-heading" />
        </>
      ),
    });
  } else if (!games) {
    tabs.push(
      {
        id: "overview",
        label: "Overview",
        panel: (
          <>
            <SeasonNumbers
              row={null}
              averages={player.averages}
              ranks={seasonRanks(season.totals, code)}
            />
            <Message>
              Game-by-game stats are unavailable right now. Season averages above are up
              to date.
            </Message>
          </>
        ),
      },
      {
        id: "log",
        label: "Game log",
        panel: <Message>The game log is unavailable right now.</Message>,
      },
      {
        id: "stats",
        label: "Stats",
        panel: <Message>Detailed season stats are unavailable right now.</Message>,
      },
    );
  } else {
    // The current table, for the "vs top 6" split; from the same season entry.
    const topClubs = new Set(
      (await getStandings()).slice(0, TOP_CLUBS).map((r) => r.team.code),
    );
    tabs.push(...playedTabs(player, games, log, next, season, roster, clubs, topClubs));
  }
  tabs.push({ id: "info", label: "Info", panel: info });

  return (
    <div className="space-y-6">
      <BackButton fallback="/players" />
      <PlayerHeader
        player={player}
        next={next}
        form={form && { ...form, window: DEFAULT_FORM_WINDOW }}
      />
      <GameTabs
        label="Player sections"
        tabs={tabs}
        stickUnder="navbar"
        back={<BackIcon fallback="/players" />}
      />
    </div>
  );
}

/** Overview, Game log and Stats of a player with games. */
function playedTabs(
  player: Player,
  games: PlayerGameLine[],
  log: GameLogEntry[],
  next: ScheduledGame | undefined,
  season: Awaited<ReturnType<typeof getSeason>>,
  roster: RosterEntry[],
  clubs: CareerStint[],
  topClubs: ReadonlySet<string>,
): GameTab[] {
  const seasonPir = player.averages!.pir;
  const played = playedGames(games).toReversed(); // newest first
  const lines = games.map((g) => g.line);
  const averages = statRow(lines, "averages");
  const totals = statRow(lines, "totals");
  const ranks = seasonRanks(season.totals, player.code);
  const splits = playerSplits(games, topClubs);
  const slots = roundSlots(log, roster, season.schedule);

  if (!averages || !totals || played.length === 0) {
    // In the season totals but no line with minutes here: nothing per game to show.
    return [
      {
        id: "overview",
        label: "Overview",
        panel: <SeasonNumbers row={null} averages={player.averages!} ranks={ranks} />,
      },
    ];
  }

  const byClub = seasonRows(games, "totals");
  const clubRows: Record<"averages" | "totals" | "per36", ClubItem[]> | null =
    byClub.length > 1
      ? {
          averages: seasonRows(games, "averages"),
          totals: byClub,
          per36: byClub.map((i) => ({ team: i.team, row: per36(i.row) })),
        }
      : null;

  return [
    {
      id: "overview",
      label: "Overview",
      panel: (
        // Phone: one column in reading order (`order-*`). From `lg` two
        // columns; the column wrappers are `contents` below it.
        <div className="flex flex-col gap-6 lg:grid lg:grid-cols-12 lg:items-start">
          <div className="contents lg:col-span-8 lg:block lg:space-y-6">
            <div className="order-1">
              <SeasonNumbers row={averages} averages={player.averages!} ranks={ranks} />
            </div>
            <div className="order-2">
              <LastGame game={played[0]} />
            </div>
            <div className="order-5">
              <RecentGames games={played} seasonLabel={SEASON_LABEL} />
            </div>
            <div className="order-6">
              <PirThroughSeason slots={slots} seasonPir={seasonPir} />
            </div>
          </div>
          <div className="contents lg:col-span-4 lg:block lg:space-y-6">
            {/* From `lg` the next game is in the header. */}
            {next && (
              <div className="order-3 lg:hidden">
                <NextGame game={next} teamCode={player.team.code} />
              </div>
            )}
            <div className="order-4">
              <FormSection games={log} slots={slots} seasonPir={seasonPir} />
            </div>
            <div className="order-7">
              <Shooting totals={totals} />
            </div>
            <div className="order-8">
              <SplitsTable splits={splits} compact />
            </div>
            <div className="order-9">
              <CareerTimeline career={clubs} headingId="overview-clubs-heading" />
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "log",
      label: "Game log",
      panel: <GameLog games={played} seasonLabel={SEASON_LABEL} />,
    },
    {
      id: "stats",
      label: "Stats",
      panel: (
        <StatsTab
          seasonLabel={SEASON_LABEL}
          rows={{ averages, totals, per36: per36(totals) }}
          ranks={ranks}
          clubs={clubRows}
          splits={splits}
        />
      ),
    },
  ];
}

/**
 * The only club of a player who did not move: since the start of his
 * latest active contract there, when the roster knows it.
 */
function currentStint(player: Player, roster: RosterEntry[]): CareerStint {
  const starts = roster
    .filter((e) => e.role === "J" && e.active && e.club.code === player.team.code)
    .map((e) => e.startDate)
    .filter((d): d is number => d !== null);
  return {
    club: player.team,
    from: starts.length ? Math.max(...starts) : null,
    to: null,
    current: true,
  };
}

/** Basic facts (only those we have) and this season's clubs. */
function InfoTab({ player, clubs }: { player: Player; clubs: CareerStint[] }) {
  const age = ageFrom(player.birthDate);
  const born = player.birthDate
    ? formatStintDate(Date.parse(`${player.birthDate.slice(0, 10)}T00:00:00Z`))
    : null;
  const facts: [string, string][] = [];
  if (player.position) facts.push(["Position", POSITION_LABEL[player.position]]);
  if (player.jerseyNumber) facts.push(["Number", `#${player.jerseyNumber}`]);
  if (player.country) facts.push(["Nationality", player.country]);
  if (born) facts.push(["Born", age != null ? `${born} (age ${age})` : born]);
  if (player.heightCm) facts.push(["Height", `${player.heightCm} cm`]);
  if (player.weightKg) facts.push(["Weight", `${player.weightKg} kg`]);

  return (
    <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
      {facts.length > 0 && (
        <ProfileCard id="info-heading" title="Player">
          <dl className="divide-y divide-line">
            {facts.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 py-2.5">
                <dt className="text-ink-muted">{label}</dt>
                <dd className="text-right font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </ProfileCard>
      )}
      <CareerTimeline career={clubs} headingId="info-clubs-heading" />
    </div>
  );
}

function Message({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-lg bg-paper p-6 text-sm text-ink-muted ring-1 ring-line">
      {children}
    </p>
  );
}
