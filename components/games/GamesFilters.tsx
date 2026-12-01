"use client";

import { useRouter } from "next/navigation";

import { Dropdown } from "@/components/ui/Dropdown";

const ALL = "all";

/**
 * Round and team pickers of the games index. Every choice is its own static
 * URL (/games/round/12, /games/team/zal), so the pickers only navigate; the
 * page itself stays static and needs no `?round=`.
 *
 * @param round the round on screen, or null on a team page
 * @param team lowercase code of the team on screen, or null on a round page
 */
export function GamesFilters({
  rounds,
  teams,
  round,
  team,
}: {
  rounds: { round: number; label: string }[];
  teams: { code: string; name: string }[];
  round: number | null;
  team: string | null;
}) {
  const router = useRouter();

  const roundOptions = [
    // A team page shows the whole season, so "All" is the round it is on.
    ...(round == null ? [{ value: ALL, label: "All" }] : []),
    ...rounds.map((r) => ({ value: String(r.round), label: r.label })),
  ];
  const teamOptions = [
    { value: ALL, label: "All teams" },
    ...teams.map((t) => ({ value: t.code, label: t.name })),
  ];

  return (
    <div className="flex flex-wrap gap-2">
      <Dropdown
        label="Round"
        value={round == null ? ALL : String(round)}
        options={roundOptions}
        onChange={(value) => {
          if (value !== ALL) router.push(`/games/round/${value}`);
        }}
      />
      <Dropdown
        label="Team"
        value={team ?? ALL}
        options={teamOptions}
        onChange={(value) =>
          router.push(value === ALL ? "/games" : `/games/team/${value}`)
        }
      />
    </div>
  );
}
