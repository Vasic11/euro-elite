---
paths:
  - "app/**"
  - "components/**"
---

# UI and design rules

## Direction (agreed with the owner)

- Should feel like EuroLeague: **white and orange**, light surfaces, modern
  but not heavy. A dark theme exists since the redesign (Dec 2026): it follows
  the system by default, and the navbar toggle (system / light / dark) stores
  the choice in `localStorage` (`theme`). Every color must work in both.
- Player cards are never empty: club color background, crest, corner lines,
  jersey outline, photo with `object-cover object-top` (never crop the head).
- Results: a loss is a clear red **L**, a win a clear **W**.
- Interactions should feel fluid: subtle hover lift/shine, page fade via
  `app/template.tsx`. One deliberate motion beats effects everywhere; respect
  `prefers-reduced-motion`.
- Filters are dropdowns/segmented controls, and they **wrap** on mobile
  (a dropdown inside `overflow-x` gets clipped).
- One Back button, `BackButton` (label "Back"): a real link to the default
  list (All teams, Players, Games); on click, if the previous page in this tab
  is ours (Navigation API `currentEntry.index > 0`), `router.back()` instead,
  so the user returns to the same place and scroll. No `?from=` in links (old
  shared ones still work, the param is ignored). Tabs use `replace`, so they
  never fill the back history.
- A row that is one thing is one link: game rows are a single `<Link>`; game
  log rows use a stretched link (`STRETCHED_LINK`, `linkedRows`) with the club
  link above it. Player photo + name are always one link (photo `decorative`).

## Tokens (app/globals.css)

Use tokens, never raw hex in components: `canvas`, `paper`, `panel`, `line`,
`ink`, `ink-muted`, `ink-faint`, `accent` (EuroLeague #ff8a3d, for surfaces
and lines), `accent-ink` (orange **text**: #c4530f on light, AA contrast),
`accent-hover`, `on-accent` (text on an orange surface, never `text-ink`),
`zone-playoffs` (green, places 1-6) and `zone-playin` (blue, 7-10) for table zones,
`accent-soft`, `win`, `loss`; prepared but unused: `eurocup`,
`rating-low/mid/good/top`. Each token is a raw variable (`--bg`, `--card`,
`--text`...) switched per theme in `globals.css` and mapped with
`@theme inline`; components never need `dark:`. An inverted surface is
`bg-ink text-paper` (not `text-white`: in dark `ink` is light).
Fonts: `font-display` = Barlow Condensed (headings, names, numbers),
`font-sans` = Barlow (body), self-hosted with `next/font/local`
(`app/fonts.ts`, woff2 in `app/fonts/`), latin + latin-ext subsets, only the
weights in use; no Google Fonts requests. Club colors come from
`lib/euroleague/clubColors.ts` (ASVEL is graphite `#3d434c`, not green).

## Components

- Pages are Server Components; add `"use client"` only for state, effects or
  animation, and keep those components small.
- Reuse `components/ui/` (Dropdown, Segmented, StatTile, PageHeader,
  BackLink) before creating a new primitive.
- Images: `next/image`; the custom loader (`lib/images/cdnLoader.ts`) has the
  EuroLeague CDN resize them. Always give `sizes` (or a fixed `width`) so the
  srcset asks for a small width, but never smaller than the width the image is
  **drawn** at (a zoomed photo is wider than its box): round avatars take
  `avatarSizes(diameter, smDiameter)` matching their `sizeClass`; zoom with a
  larger absolute box (`AvatarPhoto`, `crestBox`), never a CSS `scale` on the
  image. Player photos use quality 85 (`images.qualities` in `next.config.ts`).
  `npm run shots` reports `blurry photo` when a player photo's file is
  narrower than drawn width × DPR. A new image host must be added to
  `RESIZING_HOSTS` only after checking it resizes from query parameters.
- Tables on mobile: horizontal scroll with a sticky first column; short club
  names under `sm`.
- Check every UI change at desktop and ~390px width, keyboard focus visible.
