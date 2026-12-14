import Link from "next/link";

import { ClubCrest } from "@/components/games/ClubCrest";
import { MissedGameBadge } from "@/components/players/MissedGameBadge";
import { OutBadge } from "@/components/players/OutBadge";
import { PlayerPanel } from "@/components/players/PlayerPanel";
import { ageFrom, POSITION_LABEL, splitName } from "@/lib/euroleague/format";
import type { Player } from "@/lib/euroleague/types";

/**
 * Top of the profile: photo panel, name, club (full name from `lg`, short
 * below, as in the standings) and only the facts we have, no empty "—".
 */
export function PlayerHeader({ player }: { player: Player }) {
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

      <div className="flex min-w-0 flex-1 flex-col justify-center gap-3 py-5 pr-4 sm:py-6 sm:pr-6">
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
    </header>
  );
}
