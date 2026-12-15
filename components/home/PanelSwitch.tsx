"use client";

import Link from "next/link";
import { type ReactNode, useState } from "react";

import { Segmented } from "@/components/ui/Segmented";

export type SwitchPanel = {
  id: string;
  label: string;
  panel: ReactNode;
  /** Link for the selected panel, e.g. "All 10 games" or "Full race". */
  link?: { href: string; label: string };
};

/**
 * A segmented switch over panels that are all rendered on the server: this
 * only picks which one is visible, so the home page stays one static page.
 * With a single panel there is nothing to switch and only the link shows.
 */
export function PanelSwitch({
  label,
  panels,
  initial,
}: {
  label: string;
  panels: SwitchPanel[];
  /**
   * Id of the panel shown first; the first panel otherwise. It is followed
   * while the user has not picked one, so a parent may change it (the home
   * page's round follows the clock).
   */
  initial?: string;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const selected = picked ?? initial ?? panels[0]?.id;
  const active = panels.find((p) => p.id === selected) ?? panels[0];
  if (!active) return null;

  return (
    <div className="space-y-3">
      {/* Wraps to two lines on a narrow screen instead of cutting the link */}
      <div className="flex min-h-10 min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {panels.length > 1 ? (
          <Segmented
            label={label}
            value={active.id}
            options={panels.map((p) => ({ value: p.id, label: p.label }))}
            onChange={setPicked}
          />
        ) : (
          <p className="font-display text-lg font-semibold">{active.label}</p>
        )}
        {active.link && (
          <Link
            href={active.link.href}
            className="text-sm font-semibold whitespace-nowrap text-accent-ink underline-offset-4 hover:underline"
          >
            {active.link.label}
          </Link>
        )}
      </div>
      {panels.map((p) => (
        <div key={p.id} hidden={p !== active}>
          {p.panel}
        </div>
      ))}
    </div>
  );
}
