import type { GameDetail } from "@/lib/data/types";
import { matchInfo } from "@/lib/stats/gameCenter";

import { Card } from "./parts";

/**
 * Gde i ko: dvorana, gledaoci prema kapacitetu i sudije. Zaglavlje utakmice
 * drži samo kad i šta (datum, kolo), pa se ništa ne prikazuje dva puta.
 */
export function MatchInfo({
  game,
  stackFrom,
}: {
  game: GameDetail;
  /** From this width the card is in a narrow side column: one fact under another. */
  stackFrom?: "lg" | "xl";
}) {
  const facts = matchInfo(game);
  if (facts.length === 0) return null;

  return (
    <Card title="Match information">
      <dl
        className={`grid gap-x-8 gap-y-5 sm:grid-cols-3 ${
          stackFrom === "lg"
            ? "lg:grid-cols-1"
            : stackFrom === "xl"
              ? "xl:grid-cols-1"
              : ""
        }`}
      >
        {facts.map((fact) => (
          <div key={fact.label} className="space-y-1">
            <dt className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
              {fact.label}
            </dt>
            {fact.lines.map((line) => (
              <dd
                key={line}
                className="font-display text-lg leading-tight font-bold uppercase tabular-nums"
              >
                {line}
              </dd>
            ))}
          </div>
        ))}
      </dl>
    </Card>
  );
}
