import Image from "next/image";
import type { ReactNode } from "react";

import { clubColor } from "@/lib/euroleague/clubColors";
import type { TeamSummary } from "@/lib/euroleague/types";

/** Bela kartica sa naslovom, kao ostale sekcije sajta. */
export function Card({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-5 rounded-lg bg-paper p-5 ring-1 ring-line sm:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-display text-2xl leading-none font-extrabold uppercase">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Side({ team, align }: { team: TeamSummary; align: "left" | "right" }) {
  return (
    <div
      className={`flex min-w-0 items-center gap-2 ${align === "right" ? "flex-row-reverse text-right" : ""}`}
    >
      <span
        aria-hidden
        className="h-6 w-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: clubColor(team.code) }}
      />
      {team.crestUrl && (
        <Image
          src={team.crestUrl}
          alt=""
          width={64}
          height={64}
          className="h-7 w-7 shrink-0 object-contain"
        />
      )}
      <span className="truncate font-display text-lg font-bold uppercase">
        {team.shortName}
      </span>
    </div>
  );
}

/** Domaćin levo, gost desno: zaglavlje za poređenja "red po statistici". */
export function SidesHeader({ home, away }: { home: TeamSummary; away: TeamSummary }) {
  return (
    <div className="grid grid-cols-2 gap-4 border-b border-line pb-3">
      <Side team={home} align="left" />
      <Side team={away} align="right" />
    </div>
  );
}
