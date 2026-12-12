"use client";

import Link from "next/link";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

import { PlayerAvatar } from "@/components/players/PlayerAvatar";
import type { TeamSummary } from "@/lib/euroleague/types";
import type { StatRow } from "@/lib/stats/boxScore";
import { type BoxColumnKey, boxCell } from "@/lib/stats/gameView";

import { ClubCrest } from "./ClubCrest";
import { resetSheet, useSheetDrag } from "./useSheetDrag";

/** One player who got on the court, with his whole line in this game. */
export type PanelPlayer = {
  personCode: string;
  name: string;
  dorsal: number | null;
  started: boolean;
  team: TeamSummary;
  imageUrl: string | null;
  /** He still has a profile page (a player who left the league has none). */
  hasProfile: boolean;
  row: StatRow;
};

type Open = (code: string, trigger: HTMLElement) => void;

const PanelContext = createContext<Open | null>(null);

/**
 * Holds the players of the game and the one dialog that shows a player's
 * line. Any `PlayerButton` under it opens the dialog. A native `<dialog>`
 * with `showModal()`: the browser makes it a modal dialog, keeps the focus
 * inside, makes the page behind it inert and closes it on Escape. A click on
 * the dimmed backdrop closes it too, and the focus goes back to the row
 * that opened it. On a phone it is a bottom sheet that can also be dragged
 * down by its header to close (`useSheetDrag`).
 */
export function PlayerPanelProvider({
  players,
  children,
}: {
  players: PanelPlayer[];
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const titleId = useId();
  const byCode = useMemo(() => new Map(players.map((p) => [p.personCode, p])), [players]);
  const player = code ? byCode.get(code) : undefined;
  useSheetDrag(dialog);

  const open = useCallback<Open>((personCode, from) => {
    trigger.current = from;
    setCode(personCode);
  }, []);

  // Open after React has rendered the player's content into the dialog.
  useEffect(() => {
    const el = dialog.current;
    if (player && el && !el.open) {
      el.showModal();
      // Start on the close button, not on the profile link (the first focusable).
      el.querySelector<HTMLElement>("[data-panel-close]")?.focus();
      // The page behind stays where it is while the panel is open.
      document.documentElement.style.overflow = "hidden";
    }
  }, [player]);

  // Leaving the page (e.g. "Open player profile") must not leave it locked.
  useEffect(
    () => () => {
      document.documentElement.style.overflow = "";
    },
    [],
  );

  function onClose() {
    resetSheet(dialog.current);
    document.documentElement.style.overflow = "";
    setCode(null);
    trigger.current?.focus();
  }

  return (
    <PanelContext.Provider value={byCode.size > 0 ? open : null}>
      {children}
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onClose={onClose}
        // The dialog has no padding of its own, so a click on it (not on its
        // content) is a click on the backdrop.
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="m-0 mt-auto w-full max-w-none overscroll-contain rounded-t-2xl bg-paper p-0 text-ink shadow-2xl ring-1 ring-line transition-[opacity,translate] duration-200 ease-out backdrop:bg-black/50 backdrop:opacity-[var(--sheet-fade,1)] motion-reduce:transition-none lg:m-auto lg:max-w-lg lg:rounded-2xl starting:open:translate-y-6 starting:open:opacity-0"
      >
        {player && <PanelContent player={player} titleId={titleId} />}
      </dialog>
    </PanelContext.Provider>
  );
}

/**
 * The player's name (or photo and name) as a button that opens his panel.
 * Outside a `PlayerPanelProvider`, or for a player not in the box score, it
 * renders only its children.
 */
export function PlayerButton({
  code,
  className = "",
  children,
}: {
  code: string;
  className?: string;
  children: ReactNode;
}) {
  const open = useContext(PanelContext);
  if (!open) return <>{children}</>;
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={(e) => open(code, e.currentTarget)}
      className={`cursor-pointer text-left outline-none focus-visible:ring-2 focus-visible:ring-accent ${className}`}
    >
      {children}
    </button>
  );
}

const MAIN: { key: BoxColumnKey; label: string }[] = [
  { key: "min", label: "MIN" },
  { key: "pts", label: "PTS" },
  { key: "tr", label: "REB" },
  { key: "ast", label: "AST" },
  { key: "pir", label: "PIR" },
];

const SHOOTING: { key: BoxColumnKey; label: string }[] = [
  { key: "2fg", label: "2FG" },
  { key: "3fg", label: "3FG" },
  { key: "ft", label: "FT" },
];

/** Pairs shown as "3 / 5", each with both full names for screen readers. */
const PAIRS: { label: string; keys: [BoxColumnKey, BoxColumnKey]; names: string }[] = [
  { label: "OR / DR", keys: ["or", "dr"], names: "Offensive / defensive rebounds" },
  { label: "STL / TO", keys: ["stl", "to"], names: "Steals / turnovers" },
  { label: "BLK FV / AG", keys: ["fv", "ag"], names: "Blocks made / received" },
  { label: "FOULS CM / RV", keys: ["cm", "rv"], names: "Fouls committed / drawn" },
];

/**
 * Photo and name: one link to the profile when there is one (the photo is
 * decorative, the name is the link text), plain otherwise.
 */
function ProfileLink({ player, children }: { player: PanelPlayer; children: ReactNode }) {
  const className = "flex min-w-0 flex-1 items-center gap-3";
  return player.hasProfile ? (
    <Link
      href={`/players/${player.personCode}`}
      className={`group rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent ${className}`}
    >
      {children}
    </Link>
  ) : (
    <div className={className}>{children}</div>
  );
}

function PanelContent({ player, titleId }: { player: PanelPlayer; titleId: string }) {
  const { row } = player;
  const cell = (key: BoxColumnKey) => boxCell(row, key);

  return (
    <div className="flex max-h-[85dvh] flex-col lg:max-h-[80vh]">
      {/* The header is the drag area on a phone: touch-action none only here,
          so the stats below scroll as usual */}
      <div
        data-sheet-drag
        // SHEET_DRAG_ATTR in useSheetDrag
        className="shrink-0 px-5 pt-3 pb-1 select-none max-lg:touch-none sm:px-6 lg:pt-6 lg:select-auto"
      >
        {/* Grab handle: a phone sheet's usual look */}
        <span
          aria-hidden
          className="mx-auto mb-3 block h-1 w-10 rounded-full bg-line lg:hidden"
        />

        <div className="flex items-start gap-3">
          <ProfileLink player={player}>
            <PlayerAvatar
              imageUrl={player.imageUrl}
              name={player.name}
              teamCode={player.team.code}
            />
            <h2
              id={titleId}
              className={`min-w-0 font-display text-2xl leading-tight font-extrabold uppercase ${
                player.hasProfile
                  ? "underline-offset-4 group-hover:text-accent-ink group-hover:underline"
                  : ""
              }`}
            >
              {player.name}
            </h2>
          </ProfileLink>
          <form method="dialog">
            <button
              type="submit"
              data-panel-close
              aria-label="Close"
              className="-mt-1 -mr-2 flex size-11 items-center justify-center rounded-full text-ink-muted transition-colors outline-none hover:bg-canvas hover:text-ink focus-visible:ring-2 focus-visible:ring-accent"
            >
              <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
                <path
                  d="M3 3l10 10M13 3L3 13"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </form>
        </div>

        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-muted">
          <ClubCrest team={player.team} className="size-5" width={40} />
          <span className="font-semibold text-ink">{player.team.shortName}</span>
          {player.dorsal != null && <span>#{player.dorsal}</span>}
          <span className="flex items-center gap-1.5">
            <span
              aria-hidden
              className={`h-3 w-1 rounded-full ${player.started ? "bg-accent" : "bg-line"}`}
            />
            {player.started ? "Starter" : "Bench"}
          </span>
        </p>
      </div>

      <div className="min-h-0 overflow-y-auto overscroll-contain px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6">
        <dl className="mt-2 grid grid-cols-5 divide-x divide-line rounded-lg bg-canvas py-3 text-center">
          {MAIN.map(({ key, label }) => (
            <div key={key} className="flex flex-col-reverse gap-1">
              <dt className="text-xs font-semibold text-ink-muted">{label}</dt>
              <dd
                className={`font-display text-2xl leading-none font-extrabold tabular-nums ${
                  key === "pir" ? "text-accent-ink" : ""
                }`}
              >
                {cell(key).text}
              </dd>
            </div>
          ))}
        </dl>

        <dl className="mt-4 grid grid-cols-3 gap-3">
          {SHOOTING.map(({ key, label }) => {
            const c = cell(key);
            return (
              <div key={key} className="rounded-lg px-3 py-2.5 ring-1 ring-line">
                <dt className="text-xs font-semibold text-ink-muted">{label}</dt>
                <dd className="font-display text-xl leading-tight font-bold tabular-nums">
                  {c.text}
                </dd>
                <dd className="text-xs text-ink-muted tabular-nums">{c.pct}</dd>
              </div>
            );
          })}
        </dl>

        <dl className="mt-4 grid grid-cols-2 gap-x-6 text-sm sm:grid-cols-[repeat(5,auto)] sm:justify-between">
          {PAIRS.map(({ label, keys, names }) => (
            <div
              key={label}
              className="flex items-baseline justify-between gap-3 border-b border-line py-2 sm:flex-col sm:border-0"
            >
              <dt className="text-xs font-semibold text-ink-muted">
                <abbr title={names} className="no-underline">
                  {label}
                </abbr>
              </dt>
              <dd className="font-display text-lg font-bold tabular-nums">
                {cell(keys[0]).text} / {cell(keys[1]).text}
              </dd>
            </div>
          ))}
          <div className="flex items-baseline justify-between gap-3 border-b border-line py-2 sm:flex-col sm:border-0">
            <dt className="text-xs font-semibold text-ink-muted">
              <abbr title="Plus-minus" className="no-underline">
                +/−
              </abbr>
            </dt>
            <dd className="font-display text-lg font-bold tabular-nums">
              {cell("pm").text}
            </dd>
          </div>
        </dl>

        {player.hasProfile && (
          <Link
            href={`/players/${player.personCode}`}
            className="mt-5 flex h-11 items-center justify-center rounded-full bg-accent font-display text-lg font-bold text-on-accent transition-colors outline-none hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
          >
            Open player profile
          </Link>
        )}
      </div>
    </div>
  );
}
