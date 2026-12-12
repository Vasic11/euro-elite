import type { SectionId } from "./nav";

/**
 * Line icons for the five sections, 24 px grid, drawn with `currentColor` so
 * they follow the text color of the link (muted, or ink when active).
 */
export function SectionIcon({ id, className }: { id: SectionId; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {PATHS[id]}
    </svg>
  );
}

const PATHS: Record<SectionId, React.ReactNode> = {
  // House
  home: <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" />,
  // Basketball
  games: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5v17M6.2 5.8c2.6 3.4 2.6 9 0 12.4M17.8 5.8c-2.6 3.4-2.6 9 0 12.4" />
    </>
  ),
  // Bar chart
  stats: <path d="M5 20V11M12 20V4M19 20v-7M3 20h18" />,
  // Star
  fantasy: (
    <path d="m12 3.8 2.5 5.1 5.6.8-4 3.9.9 5.6L12 16.6l-5 2.6.9-5.6-4-3.9 5.6-.8z" />
  ),
  // Three dots in a row
  more: (
    <>
      <circle cx="5.5" cy="12" r="1.2" fill="currentColor" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" />
      <circle cx="18.5" cy="12" r="1.2" fill="currentColor" />
    </>
  ),
};
