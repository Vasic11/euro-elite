import Link from "next/link";

import { MissedGameBadge } from "@/components/players/MissedGameBadge";
import { OutBadge } from "@/components/players/OutBadge";
import type { GamePreview, PreviewSide, PreviewStat } from "@/lib/data/gameCenter";
import type { GameDetail } from "@/lib/data/types";
import { formatStat, ordinal } from "@/lib/euroleague/format";
import type { TeamSummary } from "@/lib/euroleague/types";
import { better, LEADER_KEYS, type TeamLeader } from "@/lib/stats/gameCenter";
import type { NeighborGame } from "@/lib/stats/gameNeighbors";
import type { HeadToHead as HeadToHeadData } from "@/lib/stats/h2h";
import { formatRecord, type StandingRow } from "@/lib/stats/standings";

import { ClubsHeader } from "../ClubsHeader";
import { type LeaderEntry, LeaderTable } from "../LeaderTable";
import { GameNeighbors } from "./GameNeighbors";
import { HeadToHeadSummary } from "./HeadToHead";
import { MatchInfo } from "./MatchInfo";
import { Card } from "./parts";
import { StandingsCard } from "./StandingsCard";

/**
 * Preview pred utakmicu. Računar: levo forma, poređenje sezone (mesto na
 * tabeli pa svih 11 stavki sa rangom u ligi), lideri timova i ko nedostaje
 * (samo ako neko nedostaje); desno red-sažetak međusobnih duela (vodi na tab
 * H2H), podaci o utakmici i kompaktna tabela sa oba tima. Telefon: jedna
 * kolona, tim redom. Na dnu, preko cele širine, poslednji rezultat svakog
 * kluba ("Previous"). Sve iz keša: sezonski (`getGamePreview`) i istorija
 * (`getHeadToHead`).
 */
export function PreviewOverview({
  game,
  preview,
  h2h,
  standings,
  previous,
}: {
  game: GameDetail;
  preview: GamePreview;
  h2h: HeadToHeadData;
  standings: StandingRow[];
  /** Each club's latest played game (`previousGames`). */
  previous: NeighborGame[];
}) {
  const home = game.home.team;
  const away = game.away.team;
  // Players in the preview are current players: every one has a profile.
  const entry = (leader: TeamLeader | undefined): LeaderEntry | null =>
    leader
      ? {
          personCode: leader.player.code,
          name: leader.player.name,
          href: `/players/${leader.player.code}`,
          imageUrl: leader.player.imageUrl,
          teamCode: leader.player.team.code,
          text: formatStat(leader.value),
          detail: null,
        }
      : null;
  const absent = preview.home.absent.length > 0 || preview.away.absent.length > 0;
  const place = (code: string) => {
    const i = standings.findIndex((r) => r.team.code === code);
    return i < 0 ? null : { rank: i + 1, row: standings[i] };
  };

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="min-w-0 space-y-6">
        <Card title="Form" aside={<p className="text-sm text-ink-muted">Last 5 games</p>}>
          <div className="space-y-4">
            <FormLine team={home} side={preview.home} />
            <FormLine team={away} side={preview.away} />
          </div>
        </Card>

        <Card
          title="Season comparison"
          aside={<p className="text-sm text-ink-muted">Per game, rank in the league</p>}
        >
          <div className="@container mx-auto max-w-3xl space-y-1">
            <ClubsHeader home={home} away={away} />
            <ul className="divide-y divide-line">
              <StandingsRow home={place(home.code)} away={place(away.code)} />
              {preview.stats.map((stat) => (
                <StatRow key={stat.key} stat={stat} />
              ))}
            </ul>
          </div>
        </Card>

        <Card
          title="Team leaders"
          aside={<p className="text-sm text-ink-muted">Per game</p>}
        >
          <LeaderTable
            home={home}
            away={away}
            rows={LEADER_KEYS.map(({ key, label }) => {
              const h = preview.home.leaders.find((l) => l.key === key);
              const a = preview.away.leaders.find((l) => l.key === key);
              return {
                key,
                label,
                home: entry(h),
                away: entry(a),
                // Compared at display precision, so 14.3 vs 14.3 is a tie.
                better: better(
                  h ? Number(formatStat(h.value)) : null,
                  a ? Number(formatStat(a.value)) : null,
                ),
              };
            })}
          />
        </Card>

        {absent && (
          <Card title="Missing players">
            <div className="space-y-6">
              <Absent team={home} side={preview.home} />
              <Absent team={away} side={preview.away} />
            </div>
          </Card>
        )}
      </div>

      <div className="min-w-0 space-y-6">
        <HeadToHeadSummary game={game} h2h={h2h} />
        <MatchInfo game={game} stackFrom="lg" />
        <StandingsCard rows={standings} highlight={[home.code, away.code]} />
      </div>

      {previous.length > 0 && (
        <div className="min-w-0 lg:col-span-2">
          <GameNeighbors title="Previous" games={previous} />
        </div>
      )}
    </div>
  );
}

/**
 * A row of the season comparison: home side, label, away side. The side
 * columns are `minmax(0, 1fr)`, so they may get narrower than their content
 * (plain `1fr` cannot, and pushed the row 19 px out of the card at 320 px:
 * value plus rank need ~92 px, a side got ~64). Inline needs ~304 px, so in
 * a card narrower than 19.5rem the rank goes under the value in every row;
 * the wrap is the last guard for any width.
 */
const COMPARISON_ROW =
  "grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 py-2.5";
const SIDE = "flex flex-wrap gap-x-2 gap-y-0.5 items-baseline @max-[19.5rem]:flex-col";
const SIDE_LEFT = "@max-[19.5rem]:items-start";
const SIDE_RIGHT = "flex-row-reverse @max-[19.5rem]:items-end";

/** Place in the table and the record; the higher place is the better one. */
function StandingsRow({
  home,
  away,
}: {
  home: { rank: number; row: StandingRow } | null;
  away: { rank: number; row: StandingRow } | null;
}) {
  if (!home && !away) return null;
  const h = home?.rank ?? null;
  const a = away?.rank ?? null;
  const side = (s: typeof home, isBetter: boolean, align: "left" | "right") => (
    <div className={`${SIDE} ${align === "right" ? SIDE_RIGHT : SIDE_LEFT}`}>
      <span
        className={`font-display text-2xl leading-none font-bold tabular-nums ${isBetter ? "text-ink" : "text-ink-faint"}`}
      >
        {s ? ordinal(s.rank) : "—"}
      </span>
      {s && (
        <span
          className={`text-xs tabular-nums ${isBetter ? "font-semibold text-accent-ink" : "text-ink-muted"}`}
        >
          {formatRecord(s.row)}
        </span>
      )}
    </div>
  );
  return (
    <li className={COMPARISON_ROW}>
      {side(home, h != null && (a == null || h < a), "left")}
      <span className="w-24 text-center text-xs font-semibold tracking-wide text-ink-muted uppercase sm:w-32">
        Standings
      </span>
      {side(away, a != null && (h == null || a < h), "right")}
    </li>
  );
}

function StatRow({ stat }: { stat: PreviewStat }) {
  const h = stat.home.rank;
  const a = stat.away.rank;
  const value = (v: number | null) =>
    v == null ? "—" : stat.percent ? `${v.toFixed(1)}%` : formatStat(v);
  const side = (s: PreviewStat["home"], better: boolean, align: "left" | "right") => (
    <div className={`${SIDE} ${align === "right" ? SIDE_RIGHT : SIDE_LEFT}`}>
      <span
        className={`font-display text-2xl leading-none font-bold tabular-nums ${better ? "text-ink" : "text-ink-faint"}`}
      >
        {value(s.value)}
      </span>
      {s.rank != null && (
        <span
          className={`text-xs tabular-nums ${better ? "font-semibold text-accent-ink" : "text-ink-muted"}`}
        >
          {ordinal(s.rank)}
        </span>
      )}
    </div>
  );
  return (
    <li className={COMPARISON_ROW}>
      {side(stat.home, h != null && (a == null || h < a), "left")}
      <span className="w-24 text-center text-xs font-semibold tracking-wide text-ink-muted uppercase sm:w-32">
        {stat.label}
      </span>
      {side(stat.away, a != null && (h == null || a < h), "right")}
    </li>
  );
}

function FormLine({ team, side }: { team: TeamSummary; side: PreviewSide }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="font-display text-lg font-bold uppercase">{team.shortName}</span>
      {side.form.length === 0 ? (
        <span className="text-sm text-ink-muted">No games yet</span>
      ) : (
        <ol
          className="flex gap-1"
          aria-label={`${team.shortName}, last games (newest last)`}
        >
          {side.form.map((r) => (
            <li key={r.gameCode}>
              <Link
                href={`/games/${r.gameCode}`}
                title={`${r.result === "W" ? "Won" : "Lost"} ${r.teamScore}–${r.opponentScore} ${r.isHome ? "vs" : "at"} ${r.opponent.shortName}`}
                // The same solid marks as the standings table, newest on the right.
                className={`flex size-7 items-center justify-center rounded-[4px] font-display text-[15px] leading-none font-bold text-white transition-transform hover:-translate-y-0.5 motion-reduce:transition-none ${
                  r.result === "W" ? "bg-form-win" : "bg-form-loss"
                }`}
              >
                {r.result}
                <span className="sr-only">
                  {" "}
                  {r.teamScore}–{r.opponentScore} {r.isHome ? "vs" : "at"}{" "}
                  {r.opponent.shortName}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function Absent({ team, side }: { team: TeamSummary; side: PreviewSide }) {
  return (
    <div className="space-y-2">
      <h3 className="font-display text-lg font-bold uppercase">{team.shortName}</h3>
      {side.absent.length === 0 ? (
        <p className="text-sm text-ink-muted">Everyone played the last game.</p>
      ) : (
        <ul className="space-y-2">
          {side.absent.map((p) => (
            <li key={p.code} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Link
                href={`/players/${p.code}`}
                className="font-semibold hover:text-accent-ink hover:underline"
              >
                {p.name}
              </Link>
              {p.outSince ? <OutBadge since={p.outSince} /> : <MissedGameBadge />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
