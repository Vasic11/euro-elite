import type { Metadata } from "next";

import { ThemePicker } from "@/components/layout/ThemePicker";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = {
  title: "More",
  description: "Theme, about the project and where the data comes from.",
};

export default function MorePage() {
  return (
    <div className="max-w-2xl">
      <PageHeader title="More" />
      <div className="space-y-4">
        <Card title="Theme">
          <p>System follows your device; Light and Dark stay as you set them.</p>
          <div className="mt-4">
            <ThemePicker />
          </div>
        </Card>

        <Card title="About">
          <p>
            EuroElite is a portfolio project: EuroLeague player and team stats, current
            form, standings and an MVP race, computed from every box score of the season.
            The code is on{" "}
            <a
              href="https://github.com/Vasic11/euro-elite"
              className="font-semibold text-ink underline underline-offset-4 hover:text-accent-ink"
            >
              GitHub
            </a>
            .
          </p>
        </Card>

        <Card title="Data">
          <p>
            Schedules, rosters and box scores come from the public EuroLeague API. They
            are stored in our own database, which syncs after games, so a result can take
            a while to appear here. Averages, standings and the MVP index are computed by
            us and can differ from the official numbers.
          </p>
        </Card>

        <Card title="Disclaimer">
          <p>
            This is an unofficial fan project. It is not affiliated with, endorsed by or
            connected to Euroleague Basketball. Club names, crests and player photos
            belong to their owners.
          </p>
        </Card>
      </div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg bg-paper p-5 text-ink-muted ring-1 ring-line sm:p-6">
      <h2 className="mb-2 font-display text-2xl font-bold text-ink uppercase">{title}</h2>
      {children}
    </section>
  );
}
