import type { StatMode } from "@/lib/stats/boxScore";
import type { TeamStatLine } from "@/lib/stats/teamView";

/**
 * A club stat line for display: the number ("82.4", "1154", "+3.1",
 * "52.1%") and, for shooting, made-attempted ("28.4-54.0", "398-756").
 */
export function formatTeamStat(
  line: TeamStatLine,
  mode: StatMode,
): { value: string; madeAttempted: string | null } {
  const count = (n: number) => (mode === "totals" ? String(Math.round(n)) : n.toFixed(1));
  if (line.value == null) return { value: "—", madeAttempted: null };
  if (line.made != null && line.attempted != null) {
    return {
      value: `${line.value.toFixed(1)}%`,
      madeAttempted: `${count(line.made)}-${count(line.attempted)}`,
    };
  }
  const text = count(line.value);
  return {
    value: line.signed && line.value > 0 ? `+${text}` : text,
    madeAttempted: null,
  };
}
