import type { GameDetail } from "@/lib/data/types";
import { matchInfo } from "@/lib/stats/gameCenter";

import { Card } from "./parts";

/**
 * Gde i ko: dvorana, gledaoci prema kapacitetu i sudije. Zaglavlje utakmice
 * drži samo kad i šta (datum, kolo), pa se ništa ne prikazuje dva puta.
 */
export function MatchInfo({
  game,
  stacked = false,
}: {
  game: GameDetail;
  /** One fact under another (a narrow side column). */
  stacked?: boolean;
}) {
  const facts = matchInfo(game);
  if (facts.length === 0) return null;

  return (
    <Card title="Match information">
      <dl className={`grid gap-x-8 gap-y-5 ${stacked ? "" : "sm:grid-cols-3"}`}>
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
