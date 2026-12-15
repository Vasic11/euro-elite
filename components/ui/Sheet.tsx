"use client";

import { type ReactNode, useEffect, useId, useRef } from "react";

import { resetSheet, useSheetDrag } from "@/components/games/useSheetDrag";

/**
 * A bottom sheet on a phone, a centered dialog from `lg`: the same native
 * `<dialog>` as the game's player panel (`PlayerPanel`), with its look and
 * its drag-down-to-close (`useSheetDrag`). `showModal()` keeps the focus
 * inside, makes the page behind inert and closes on Escape; a click on the
 * backdrop closes it, and the page behind does not scroll while it is open.
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Stays at the bottom while the content scrolls (e.g. "Show 120 players"). */
  footer?: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useSheetDrag(dialog);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
      document.documentElement.style.overflow = "hidden";
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  // Leaving the page must not leave it locked.
  useEffect(
    () => () => {
      document.documentElement.style.overflow = "";
    },
    [],
  );

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={() => {
        resetSheet(dialog.current);
        document.documentElement.style.overflow = "";
        onClose();
      }}
      // The dialog has no padding of its own: a click on it is a click on the backdrop.
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      className="m-0 mt-auto w-full max-w-none overscroll-contain rounded-t-2xl bg-paper p-0 text-ink shadow-2xl ring-1 ring-line transition-[opacity,translate] duration-200 ease-out backdrop:bg-black/50 backdrop:opacity-[var(--sheet-fade,1)] motion-reduce:transition-none lg:m-auto lg:max-w-lg lg:rounded-2xl starting:open:translate-y-6 starting:open:opacity-0"
    >
      <div className="flex max-h-[85dvh] flex-col lg:max-h-[80vh]">
        <div
          // SHEET_DRAG_ATTR in useSheetDrag: only the header drags
          data-sheet-drag
          className="shrink-0 px-5 pt-3 pb-2 select-none max-lg:touch-none lg:pt-5"
        >
          <span
            aria-hidden
            className="mx-auto mb-3 block h-1 w-10 rounded-full bg-line lg:hidden"
          />
          <div className="flex items-center justify-between gap-3">
            <h2 id={titleId} className="font-display text-2xl font-extrabold uppercase">
              {title}
            </h2>
            <form method="dialog">
              <button
                type="submit"
                aria-label="Close"
                className="-mr-2 flex size-11 items-center justify-center rounded-full text-ink-muted transition-colors outline-none hover:bg-canvas hover:text-ink focus-visible:ring-2 focus-visible:ring-accent"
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
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4">
          {children}
        </div>
        {footer && (
          <div className="shrink-0 border-t border-line px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </div>
    </dialog>
  );
}
