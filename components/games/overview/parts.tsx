import type { ReactNode } from "react";

/** A white card with a title, like the other sections of the site. */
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
