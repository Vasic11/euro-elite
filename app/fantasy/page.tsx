import type { Metadata } from "next";

import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = {
  title: "Fantasy",
  description: "EuroLeague fantasy tools, coming soon.",
};

export default function FantasyPage() {
  return (
    <div>
      <PageHeader title="Fantasy" />
      <section className="max-w-xl rounded-lg bg-paper p-6 ring-1 ring-line">
        <p className="inline-block rounded-full bg-accent-soft px-3 py-1 text-sm font-semibold text-accent-ink">
          Coming soon
        </p>
        <p className="mt-4 text-ink-muted">
          Next-round projections, the best team for a budget, transfer tips and schedule
          difficulty, built from the same box scores as the rest of the site.
        </p>
      </section>
    </div>
  );
}
