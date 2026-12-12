"use client";

import { type RefObject, useEffect } from "react";

import { backdropOpacity, DRAG_SLOP_PX, sheetOffset, shouldDismiss } from "./sheetDrag";

/** Below `lg` the panel is a bottom sheet; from `lg` a centered dialog (no drag). */
const SHEET_QUERY = "(max-width: 1023.98px)";
const CLOSE_MS = 200;
const SNAP_MS = 180;
/** A finger that stopped this long before lifting has no speed left. */
const STILL_MS = 80;

/** Marks the drag area inside the sheet (handle and header). */
export const SHEET_DRAG_ATTR = "data-sheet-drag";

type Drag = {
  pointerId: number;
  zone: HTMLElement;
  startY: number;
  /** Past the slop: the sheet follows the finger. */
  active: boolean;
  offset: number;
  /** Last sample, for the release speed (px/ms, positive = down). */
  lastY: number;
  lastT: number;
  velocity: number;
};

/** Clears what a drag left on the dialog (position, transition, backdrop). */
export function resetSheet(sheet: HTMLElement | null) {
  if (!sheet) return;
  sheet.style.transform = "";
  sheet.style.transition = "";
  sheet.style.removeProperty("--sheet-fade");
}

/**
 * Drag-to-close for the phone bottom sheet (`<dialog>`). A press inside the
 * element marked `data-sheet-drag` (handle and header, which have
 * `touch-action: none`, so the rest of the sheet scrolls as usual) starts a
 * drag once it moves a few pixels. While dragging, the sheet follows the
 * finger (transform, no transition) and the backdrop fades with it
 * (`--sheet-fade`). On release it closes when pulled past a quarter of its
 * height or flicked down; otherwise it springs back. Upward pulls are
 * damped. A cancelled pointer springs back. With reduced motion there is no
 * animation: it only closes or snaps back. A drag never ends in a click on
 * the header's link or close button. Native listeners in an effect: the
 * DOM is changed outside React, frame by frame, without re-rendering.
 */
export function useSheetDrag(sheet: RefObject<HTMLDialogElement | null>) {
  useEffect(() => {
    const dialog = sheet.current;
    if (!dialog) return;
    let drag: Drag | null = null;
    let suppressClick = false;
    const timers: number[] = [];
    const reducedMotion = () =>
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const place = (offset: number) => {
      dialog.style.transform = offset === 0 ? "" : `translateY(${offset}px)`;
      dialog.style.setProperty(
        "--sheet-fade",
        String(backdropOpacity(offset, dialog.offsetHeight)),
      );
    };

    const finish = (to: "close" | "back") => {
      const instant = reducedMotion();
      if (to === "close") {
        if (instant) {
          dialog.close(); // onClose resets the styles
          return;
        }
        dialog.style.transition = `transform ${CLOSE_MS}ms ease-in`;
        dialog.style.transform = "translateY(100%)";
        dialog.style.setProperty("--sheet-fade", "0");
        timers.push(window.setTimeout(() => dialog.close(), CLOSE_MS));
        return;
      }
      dialog.style.transition = instant ? "" : `transform ${SNAP_MS}ms ease-out`;
      place(0);
      timers.push(
        window.setTimeout(
          () => {
            dialog.style.transition = "";
          },
          instant ? 0 : SNAP_MS,
        ),
      );
    };

    const onDown = (e: PointerEvent) => {
      // A touch drag is not followed by a click: never carry the flag to a new press.
      suppressClick = false;
      const zone = (e.target as Element).closest<HTMLElement>(`[${SHEET_DRAG_ATTR}]`);
      if (!zone || !e.isPrimary || e.button !== 0) return;
      if (!window.matchMedia(SHEET_QUERY).matches) return;
      drag = {
        pointerId: e.pointerId,
        zone,
        startY: e.clientY,
        active: false,
        offset: 0,
        lastY: e.clientY,
        lastT: e.timeStamp,
        velocity: 0,
      };
    };

    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.pointerId) return;
      const dy = e.clientY - drag.startY;
      if (!drag.active) {
        if (Math.abs(dy) < DRAG_SLOP_PX) return;
        drag.active = true;
        try {
          drag.zone.setPointerCapture(e.pointerId);
        } catch {
          // The pointer is already gone: the drag still works while it is over the sheet.
        }
        dialog.style.transition = "none";
      }
      const dt = e.timeStamp - drag.lastT;
      if (dt > 0) drag.velocity = (e.clientY - drag.lastY) / dt;
      drag.lastY = e.clientY;
      drag.lastT = e.timeStamp;
      drag.offset = sheetOffset(dy);
      place(drag.offset);
    };

    const onUp = (e: PointerEvent) => {
      const d = drag;
      if (!d || e.pointerId !== d.pointerId) return;
      drag = null;
      if (!d.active) return;
      suppressClick = true;
      const velocity = e.timeStamp - d.lastT > STILL_MS ? 0 : d.velocity;
      finish(shouldDismiss(d.offset, dialog.offsetHeight, velocity) ? "close" : "back");
    };

    const onCancel = (e: PointerEvent) => {
      const d = drag;
      if (!d || e.pointerId !== d.pointerId) return;
      drag = null;
      if (d.active) finish("back");
    };

    // The click that follows a mouse drag must not open the profile, close the
    // sheet or reach the backdrop handler (capture runs before React's).
    const onClick = (e: MouseEvent) => {
      if (!suppressClick) return;
      suppressClick = false;
      e.preventDefault();
      e.stopPropagation();
    };

    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointermove", onMove);
    dialog.addEventListener("pointerup", onUp);
    dialog.addEventListener("pointercancel", onCancel);
    dialog.addEventListener("click", onClick, true);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointermove", onMove);
      dialog.removeEventListener("pointerup", onUp);
      dialog.removeEventListener("pointercancel", onCancel);
      dialog.removeEventListener("click", onClick, true);
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [sheet]);
}
