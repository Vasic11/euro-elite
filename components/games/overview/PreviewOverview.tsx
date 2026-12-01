import Link from "next/link";

import { MissedGameBadge } from "@/components/players/MissedGameBadge";
import { OutBadge } from "@/components/players/OutBadge";
import type { GamePreview, PreviewSide, PreviewStat } from "@/lib/data/gameCenter";
import type { GameDetail } from "@/lib/data/types";
import { formatDayMonth, formatStat, ordinal } from "@/lib/euroleague/format";
import type { TeamSummary } from "@/lib/euroleague/types";
import { better, LEADER_KEYS, type TeamLeader } from "@/lib/stats/gameCenter";

import { ClubsHeader } from "../ClubsHeader";
import { type LeaderEntry, LeaderTable } from "../LeaderTable";
import { MatchInfo } from "./MatchInfo";
import { Card } from "./parts";

/**
 * Overview pred utakmicu: kako timovi stoje u sezoni (sa rangom u ligi),
 * njihovi lideri, forma, međusobni dueli ove sezone i ko nedostaje.
 * Sve iz sezonskog keša (`getGamePreview`).
 */
export function PreviewOverview({
  game,
  preview,
}: {
  game: GameDetail;
  preview: GamePreview;
}) {
  const from = `?from=${encodeURIComponent(`/games/${game.gameCode}`)}`;
  const home = game.home.team;
  const away = game.away.team;
  // Players in the preview are current players: every one has a profile.
  const entry = (leader: TeamLeader | undefined): LeaderEntry | null =>
    leader
      ? {
          personCode: leader.player.code,
          name: leader.player.name,
          href: `/players/${leader.player.code}${from}`,
          imageUrl: leader.player.imageUrl,
          teamCode: leader.player.team.code,
          text: formatStat(leader.value),
          detail: null,
        }
      : null;
  const absent = preview.home.absent.length > 0 || preview.away.absent.length > 0;

  return (
    <>
      <Card
        title="Season comparison"
        aside={<p className="text-sm text-ink-muted">Per game, rank in the league</p>}
      >
        {/* Narrower than the card on desktop, so the eye can jump across a row */}
        <div className="mx-auto max-w-3xl space-y-1">
          <ClubsHeader home={home} away={away} />
          <ul className="divide-y divide-line">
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

      <div className={`grid items-start gap-6 ${absent ? "lg:grid-cols-2" : ""}`}>
        <Card title="Form" aside={<p className="text-sm text-ink-muted">Last 5 games</p>}>
          <div className="space-y-4">
            <FormLine team={home} side={preview.home} />
            <FormLine team={away} side={preview.away} />
          </div>

          {preview.meetings.length > 0 && (
            <div className="space-y-2 border-t border-line pt-4">
              <h3 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
                Meetings this season
              </h3>
              <ul className="space-y-1">
                {preview.meetings.map((g) => (
                  <li key={g.gameCode}>
                    <Link
                      href={`/games/${g.gameCode}`}
                      className="flex items-baseline justify-between gap-3 rounded px-2 py-1.5 hover:bg-canvas"
                    >
                      <span className="text-sm text-ink-muted">
                        {formatDayMonth(g.date)}
                      </span>
                      <span className="font-display text-lg font-bold">
                        {g.home.shortName}{" "}
                        <span className="tabular-nums">
                          {g.played ? `${g.homeScore}–${g.awayScore}` : "vs"}
                        </span>{" "}
                        {g.away.shortName}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        {absent && (
          <Card title="Missing players">
            <div className="space-y-6">
              <Absent team={home} side={preview.home} from={from} />
              <Absent team={away} side={preview.away} from={from} />
            </div>
          </Card>
        )}
      </div>

      <MatchInfo game={game} />
    </>
  );
}

function StatRow({ stat }: { stat: PreviewStat }) {
  const h = stat.home.rank;
  const a = stat.away.rank;
  const value = (v: number | null) =>
    v == null ? "—" : stat.percent ? `${v.toFixed(1)}%` : formatStat(v);
  const side = (s: PreviewStat["home"], better: boolean, align: "left" | "right") => (
    <div
      className={`flex items-baseline gap-2 ${align === "right" ? "flex-row-reverse" : ""}`}
    >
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
    <li className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 py-2.5">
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
        <ol className="flex gap-1.5" aria-label={`${team.shortName}, last games`}>
          {side.form.map((r) => (
            <li key={r.gameCode}>
              <Link
                href={`/games/${r.gameCode}`}
                title={`${r.result === "W" ? "Won" : "Lost"} ${r.teamScore}–${r.opponentScore} ${r.isHome ? "vs" : "at"} ${r.opponent.shortName}`}
                className={`flex h-8 w-8 items-center justify-center rounded font-display text-base font-bold text-white transition-transform hover:-translate-y-0.5 motion-reduce:transition-none ${
                  r.result === "W" ? "bg-win" : "bg-loss"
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

function Absent({
  team,
  side,
  from,
}: {
  team: TeamSummary;
  side: PreviewSide;
  from: string;
}) {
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
                href={`/players/${p.code}${from}`}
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
