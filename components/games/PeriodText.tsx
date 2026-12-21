/**
 * A period label ("Q4 · 03:06", "End Q1", "Q2") with every quarter's "Q" in
 * Barlow (`font-sans`): in Barlow Condensed the Q's tail is so short that
 * "Q4" reads as "04". The digits stay in the surrounding font. No hooks, so
 * server and client components both use it; the text itself is unchanged
 * (screen readers and copy-paste still get "Q4").
 */
export function PeriodText({ text }: { text: string }) {
  const parts = text.split(/(Q(?=\d))/);
  if (parts.length === 1) return text;
  return parts.map((part, i) =>
    part === "Q" ? (
      <span key={i} className="font-sans">
        Q
      </span>
    ) : (
      part
    ),
  );
}
