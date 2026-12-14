import Link from "next/link";

import { ClubCrest } from "@/components/games/ClubCrest";
import { MissedGameBadge } from "@/components/players/MissedGameBadge";
import { OutBadge } from "@/components/players/OutBadge";
import { PlayerPanel } from "@/components/players/PlayerPanel";
import { Rank } from "@/components/players/stats/StatsTab";
import { ageFrom, formatStat, POSITION_LABEL, splitName } from "@/lib/euroleague/format";
import type { Player } from "@/lib/euroleague/types";
import { type RankKey, type SeasonRanks, topRanks } from "@/lib/stats/playerView";

/**
 * Top of the profile: photo panel, name, club (full name from `lg`, short
 * below, as in the standings) and only the facts we have, no empty "—".
 * From `lg` its right part holds the four main season numbers, with the
 * league rank (top 30) as in the Season card.
 */
export function PlayerHeader({
  player,
  numbers,
  ranks,
}: {
  player: Player;
  /** The Season card's numbers: from his games when they loaded, else the season averages. */
  numbers: HeaderValues | null;
  ranks: SeasonRanks;
}) {
  const { first, last } = splitName(player.name);
  const age = ageFrom(player.birthDate);
  const facts: [string, string][] = [];
  if (player.position) facts.push(["Position", POSITION_LABEL[player.position]]);
  if (player.jerseyNumber) facts.push(["Number", `#${player.jerseyNumber}`]);
  if (player.country) facts.push(["Nationality", player.country]);
  if (age != null) facts.push(["Age", String(age)]);
  if (player.heightCm) facts.push(["Height", `${player.heightCm} cm`]);

  return (
    <header className="flex items-stretch gap-4 overflow-hidden rounded-lg bg-paper ring-1 ring-line sm:min-h-60 sm:gap-6">
      {/*
        Photo column in the photo's 3:4 from `sm`: 180 px wide, the header at
        least 240 px tall. On a phone 144 px (112 under 360 px): the widest
        that does not push the text onto more lines (the header stays
        ~225-255 px tall). The zoomed photo is drawn ~200 px wide: 192 px
        (384 on a 2x screen) from `sm`, 240 px on a phone (the 640/750 px
        files the player cards use); all are cdnLoader widths.
      */}
      <div className="relative w-28 shrink-0 min-[360px]:w-36 sm:w-45">
        <PlayerPanel
          player={player}
          sizes="(min-width: 640px) 192px, 240px"
          frame="portrait"
          priority
          decorative
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-center gap-3 py-4 pr-4 sm:py-6 sm:pr-6">
        <div>
          {player.outSince ? (
            <OutBadge since={player.outSince} className="mb-2" />
          ) : (
            player.missedLastGame && <MissedGameBadge className="mb-2" />
          )}
          <p className="text-lg leading-tight text-ink-muted sm:text-xl">{first}</p>
          <h1 className="font-display text-4xl leading-[0.9] font-extrabold break-words uppercase sm:text-6xl">
            {last}
          </h1>
          <p className="mt-2 flex items-center gap-2 font-semibold">
            <ClubCrest team={player.team} width={56} className="size-7 shrink-0" />
            <Link
              href={`/teams/${player.team.code.toLowerCase()}`}
              className="min-w-0 truncate hover:text-accent-ink hover:underline"
            >
              <span className="lg:hidden">{player.team.shortName}</span>
              <span className="hidden lg:inline">{player.team.name}</span>
            </Link>
          </p>
        </div>

        {facts.length > 0 && (
          <dl className="flex flex-wrap gap-x-5 gap-y-2">
            {facts.map(([label, value]) => (
              <div key={label} className="flex flex-col-reverse">
                <dt className="text-xs text-ink-muted">{label}</dt>
                <dd className="font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      {numbers && <HeaderNumbers values={numbers} ranks={ranks} />}
    </header>
  );
}

type HeaderValues = Record<"pir" | "points" | "rebounds" | "assists", number>;

const HEADER_NUMBERS: {
  label: string;
  title: string;
  key: RankKey;
  field: keyof HeaderValues;
}[] = [
  { label: "PIR", title: "Performance index rating", key: "pir", field: "pir" },
  { label: "PTS", title: "Points", key: "points", field: "points" },
  { label: "REB", title: "Rebounds", key: "rebounds", field: "rebounds" },
  { label: "AST", title: "Assists", key: "assists", field: "assists" },
];

/** PIR, PTS, REB and AST per game, large, from `lg` only (phones have the Season card first). */
function HeaderNumbers({ values, ranks }: { values: HeaderValues; ranks: SeasonRanks }) {
  const top = topRanks(ranks);
  return (
    <div className="hidden shrink-0 items-center border-l border-line px-6 lg:flex">
      <dl className="grid grid-cols-4 gap-x-5">
        {HEADER_NUMBERS.map((n, i) => (
          <div
            key={n.label}
            className={`flex w-20 flex-col-reverse border-t-2 pt-2 ${i === 0 ? "border-accent" : "border-line"}`}
          >
            <dt className="mt-1 flex flex-wrap items-center text-xs text-ink-muted">
              <abbr title={n.title} className="no-underline">
                {n.label}
              </abbr>
              <Rank rank={top[n.key]} />
            </dt>
            <dd
              className={`font-display text-4xl leading-none font-bold tabular-nums ${i === 0 ? "text-accent-ink" : ""}`}
            >
              {formatStat(values[n.field])}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
