import Link from "next/link";

/** A titled block of the home page, with an optional link on the right. */
export function HomeSection({
  title,
  link,
  className = "",
  children,
}: {
  title: string;
  link?: { href: string; label: string };
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`space-y-4 ${className}`}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-display text-3xl leading-none font-extrabold uppercase">
          {title}
        </h2>
        {link && (
          <Link
            href={link.href}
            className="text-sm font-semibold text-accent-ink underline-offset-4 hover:underline"
          >
            {link.label}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
