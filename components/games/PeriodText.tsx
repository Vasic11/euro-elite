/**
 * A column header of the points-by-quarter table ("Q1".."Q4", "OT") with the
 * "Q" in Barlow (`font-sans`): in Barlow Condensed its tail is so short that
 * "Q4" reads as "04". Live states say "4th" instead (`periodLabel`). The digits stay in the surrounding font. No hooks, so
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
