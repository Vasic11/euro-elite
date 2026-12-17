"use client";

import type { ReactNode } from "react";

import { LiveDot } from "./LiveDot";
import { useLive } from "./useLive";

/**
 * The time cell of an unplayed game row: the tip-off time (`children`) until
 * the browser's clock says the game is live (`isLiveAt`: started, not played,
 * under 3 h), then a red dot and "LIVE". The server and hydration render the
 * time (no clock yet), so static pages never freeze a "LIVE" into their HTML.
 */
export function LiveTime({ date, children }: { date: string; children: ReactNode }) {
  if (!useLive({ played: false, date })) return children;
  return <LiveDot />;
}
