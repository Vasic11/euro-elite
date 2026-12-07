"use client";

import { useSyncExternalStore } from "react";

import { Segmented } from "@/components/ui/Segmented";

import { chooseTheme, readThemeChoice, subscribeTheme, type ThemeChoice } from "./theme";

const OPTIONS: { value: ThemeChoice; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

/**
 * The three theme choices side by side (the header toggle cycles through the
 * same ones). The stored choice is unknown on the server, so until hydration a
 * placeholder of the same size keeps the layout still.
 */
export function ThemePicker() {
  const choice = useSyncExternalStore<ThemeChoice | null>(
    subscribeTheme,
    readThemeChoice,
    () => null,
  );

  if (!choice)
    return <div className="h-10 w-56 max-w-full rounded-full bg-canvas" aria-hidden />;
  return (
    <Segmented label="Theme" value={choice} options={OPTIONS} onChange={chooseTheme} />
  );
}
