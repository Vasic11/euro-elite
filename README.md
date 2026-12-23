# EuroElite

Scouting platforma za EuroLeague: živa statistika igrača i timova, profil igrača sa radar dijagramom, a uskoro i forma kroz kola i fantasy predlozi.

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Zod · Framer Motion · Vitest · Neon Postgres + Drizzle ORM

## Pokretanje

```bash
npm install
cp .env.example .env.local   # opciono: izbor sezone
npm run dev
```

| Skripta                       | Šta radi                                                                                                                             |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run dev`                 | razvojni server                                                                                                                      |
| `npm run build`               | produkcijski build                                                                                                                   |
| `npm run lint`                | ESLint                                                                                                                               |
| `npm run typecheck`           | TypeScript provera                                                                                                                   |
| `npm run format`              | Prettier formatiranje                                                                                                                |
| `npm test`                    | Vitest testovi                                                                                                                       |
| `npm run shots`               | screenshot-ovi (Playwright, Chromium) na 320/390/1280/1920 × light/dark + provera prelaza, grešaka i slika                           |
| `npm run db:generate`         | nova SQL migracija iz `lib/db/schema.ts`                                                                                             |
| `npm run db:migrate`          | primeni migracije na bazu (direktni `DATABASE_URL`)                                                                                  |
| `npm run db:studio`           | Drizzle Studio: pregled tabela u browseru                                                                                            |
| `npm run db:last-sync`        | poslednjih 5 sync-ova iz `sync_runs` (status, starost, izmenjeni redovi, keš)                                                        |
| `npm run db:backfill-history` | rezultati prošlih sezona (E2000 →) u `history_games`, za H2H; `-- E2025` samo jedna sezona, `--dry-run` bez baze                     |
| `npm run db:backfill-pbp`     | play-by-play i šutevi odigranih utakmica koje ih nemaju; može da se prekine i nastavi; `-- --dry-run`, `--limit 5`, `--game 144`     |
| `npm run db:*:prod`           | `db:migrate:prod`, `db:studio:prod`, `db:last-sync:prod`, `db:backfill-history:prod`, `db:backfill-pbp:prod`: isto, ali na PROD bazi |

### Screenshot-ovi (`npm run shots`)

Jednom: `npx playwright install chromium`. Zatim, dok radi `npm run dev`:

```bash
npm run shots                                              # sve stranice, širine i teme
npm run shots -- --page /players/012597 --width 390,1280   # brza provera jedne stranice
```

Slike idu u `screenshots/<širina>-<tema>/` (`<ime>.png` cela stranica, `<ime>.top.png` prvi ekran),
izveštaj u `screenshots/report.json`; folder je u `.gitignore`. Exit code 1 znači da neka stranica
ima horizontalni prelaz, grešku u konzoli, pokvarenu sliku ili pogrešan HTTP status. Lista stranica
je u `scripts/shots-pages.mjs`; animacije su isključene (`reducedMotion`), pa gestove i dalje
proveravamo na pravom telefonu.

Rezultat uživo bez prave utakmice: dev server sa snimljenim fixture-ima (`lib/live/devFixtures.ts`,
nikad u production build-u; vrednost je `LIVE_FIXTURES_SHOTS` iz tog fajla), pa stranice
`games-round-18`, `game-175`, `game-177`, `game-179`:

```bash
LIVE_FIXTURES="175=176/03-q2-box-ahead,176=176/02-tipoff-no-clock,177=176/04-halftime,178=176/05-q4-start-clock-0000,179=176/06-after-buzzer,180=176/08-final" NEXT_PUBLIC_LIVE_FIXTURES=1 npm run dev
```

### Dve baze: dev i prod

Postoje dva odvojena Neon projekta, svaki sa svojim env fajlom (oba su u
`.gitignore`, vrednosti upisuje vlasnik):

- **`.env.local` = DEV** (projekat `euro-elite-dev`). Koriste ga `npm run dev`,
  testovi i sve `db:*` skripte po podrazumevanom.
- **`.env.production.local` = PROD**. Čitaju ga samo `:prod` skripte, preko
  `scripts/prod-db.mjs`: one prvo ispišu crveni natpis `PROD DATABASE` i ime
  hosta (samo `ep-…`, bez lozinke), pa čekaju 5 s da može da se prekine sa
  Ctrl+C. `:prod` skripte pokreće samo vlasnik, nikad Claude
  (zabranjeno u `.claude/settings.json`).
- **Vercel:** Production env promenljive pokazuju na prod bazu, Preview na dev
  bazu, pa preview PR-a nikad ne dira produkciju.

**Tok migracija:**

1. promena u `lib/db/schema.ts`, pa `npm run db:generate`
2. `npm run db:migrate` (DEV)
3. push → Vercel Preview čita dev bazu
4. pre merge-a vlasnik pokreće `npm run db:migrate:prod`
5. merge → deploy

Između koraka 4 i 5 prod baza ima novu šemu, a radi još stari kod, pa migracija
mora da bude kompatibilna unazad (dodavanje kolona i tabela, ne brisanje ni
preimenovanje u istom PR-u).

## Struktura

```
app/                          rute (svaki folder = URL)
  page.tsx                    /                 naslovna: traka sezone, Featured utakmica (upcoming / live /
                                                final), kolo (poslednje/sledeće, otvoreno po satu), Player of
                                                the round, skraćena tabela, lideri sezone, MVP trka
  stats/page.tsx              /stats            Leaders: top 10 po kategoriji (Per game / Totals), link na Players
                                                sortirano po toj koloni; Stats sekcija = /stats, /players, /teams,
                                                /standings, /mvp, svaka strana u StatsShell-u
  fantasy/page.tsx            /fantasy          "Coming soon"
  more/page.tsx               /more             tema, o projektu, izvor podataka, napomena
  players/page.tsx            /players          tabela svih igrača: pretraga, filteri, Per game / Totals / Per 36,
                                                sort po koloni (?sort=pts&dir=asc&mode=totals, čita se u browseru)
  players/[code]/page.tsx     /players/:code    profil igrača: tabovi Overview / Game log / Stats / Info
                                                (#log, #stats, #info u URL-u), svi paneli u istoj statičnoj stranici
  games/page.tsx              /games            tekuće kolo (poslednje završeno, ili sledeće kad počne)
  games/round/[n]/page.tsx    /games/round/12   jedno kolo: ‹ Round 12 ▾ ›, utakmice po danima
  games/date/[day]/page.tsx   /games/date/2026-12-10  utakmice jednog dana (Beograd); By date otvara prvi dan >= danas
  games/team/[code]/page.tsx  /games/team/zal   sve utakmice jednog kluba u sezoni
  games/[code]/page.tsx       /games/:code      game center: tabovi Overview / Box score / Statistics / H2H
                                                (#box, #stats, #h2h u URL-u); pre utakmice Preview / H2H;
                                                na dnu Overview-a "Next up" (posle utakmice) ili "Previous"
                                                (pre nje), iz rasporeda (lib/stats/gameNeighbors.ts)
  teams/page.tsx              /teams            tabela svih klubova (W-L, poeni, šut, skokovi...), red vodi na klub
  teams/[code]/page.tsx       /teams/zal        klub: tabovi Overview / Roster / Games / Stats / Standings
                                                (#roster, #games, #stats, #standings); stare podrute
                                                /results, /schedule, /standings su 308 redirect (next.config.ts)
  standings/page.tsx          /standings        tabela lige (All / Home / Away, StandingsBoard) i naredno kolo;
                                                meni View: Standard / Games behind / Calendar / Margins / Streaks,
                                                pogled i teren u URL-u (?view=calendar&venue=home), čita browser
  mvp/page.tsx                /mvp              MVP trka: tekući mesec, sezona, objašnjenje formule
  mvp/[month]/page.tsx        /mvp/2026-10      jedan mesec (svi meseci iz mape su statični)
  template.tsx                                  animacija ulaska svake stranice
  loading.tsx, error.tsx, not-found.tsx   not-found: svaki 404 ("Air ball", Popular linkovi), statičan

components/
  layout/                     okvir: SiteHeader (gore; od md meni sa Stats ▾ = StatsMenu), BottomNav
                              (telefon: 5 sekcija, klizna pilula samo transform-om), Footer, Logo,
                              nav.ts (sekcije i koja ruta pripada kojoj, testovi), tema (ThemeToggle,
                              ThemePicker, theme.ts sa theme-color)
  home/                       PanelSwitch (Segmented nad panelima renderovanim na serveru),
                              PlayerOfRound, MvpCard, SeasonLeaders, HomeSection, SeasonBar,
                              Featured + FeaturedCard (narandžasta linija na vrhu, oznaka "zašto";
                              live: crveno), RoundSwitch
  mvp/                        MvpView, MvpSwitch (telefon: Month / Season, #season), MonthNav (meseci u jednom
                              redu), MvpHero (lider na boji kluba ako je kontrast >= 4.5:1), MvpList, RaceNotes
  players/                    PlayerTable (/players), PlayerPanel (foto-ploča), PlayerImage, links.ts (playerHref),
                              CareerTimeline (klubovi ove sezone)
  players/profile/            PlayerHeader, Overview (Season sa rangom, Last game, Last 5, PIR kroz sezonu, Shooting)
  players/form/               FormSection (Last 3/5/10, stubići su linkovi), PirChart (linija, tačka = utakmica)
  players/log/                GameLog (filteri, rezime; od xl: GameLogTable sa svim kolonama, ispod: grupe kolona
                              kao box score, po mesecima), GameLogTable, GameLogGroups (i Last 5 u Overview-u)
  players/stats/              StatTable (deli je i box score), StatsTab (Averages / Totals / Per 36, rang, po klubu,
                              Splits)
  games/                      MatchRow (gust red ~52px, ceo red je link; i na naslovnoj; LiveTime +
                              LiveRowSide: četvrtina, sat i rezultat iz /api/live, "LIVE" po satu browsera
                              dok podataka nema), useLiveScore (jedan deljeni poll /api/live po stranici), MatchList (kartica, po danima),
                              GamesShell (Games okvir: By round / By date, izbor kluba, tabela desno), PagerNav +
                              PagerMenu (‹ ▾ ›: linkovi, stanje u URL-u), RoundView (jedno kolo),
                              GameHeader (+ Periods, RelativeDay),
                              StickyScoreBar (telefon: traka sa rezultatom posle skrola), BoxScore (lg) +
                              BoxScoreMobile (tim i grupa kolona, bez skrola u stranu; BoxGroupTable i ScrollShadow
                              deli sa game log-om igrača), PlayerPanel (<dialog> sa
                              linijom igrača), GameTabs (klijent: bira vidljiv panel, svi paneli su već u HTML-u),
                              TeamStatistics
  games/overview/             PreviewOverview (pre utakmice), FinalOverview (posle: BestOnTeam, TeamComparison,
                              StandingsCard, GameLeaders), HeadToHead, MatchInfo
  teams/                      TeamTable (/teams), TeamHeader, TeamOverview (Next game, Last 5, Team leaders,
                              Season sa rangom, Transfers), RosterTab (samo za ovaj klub; od xl StatTable, ispod
                              BoxGroupTable; Left the club), GamesTab (Results / Upcoming po mesecima, TeamGameRow),
                              TeamStatsTab (rang "#7 / 20" + traka, Splits), ClubRankBar
  stats/                      StatsShell (bočni meni od lg + StatsTabs na telefonu), DataTable (sortirana tabela:
                              "scroll" sa grupnim naslovima i sticky kolonom, "fit" = grupa kolona na telefonu),
                              LeadersBoard, useQueryParams (stanje tabele u URL-u)
  ui/                         opšte komponente: Dropdown, Segmented, SegmentedNav (Segmented od linkova), StatTile, CountUp

lib/data/                     ono što stranice uvoze (izvor je baza)
  players.ts                  getPlayers(), getPlayer(), getTeams(), getTeam()
  games.ts                    getPlayerGameLog(): utakmice igrača
  gameDetail.ts               getGame(): jedna utakmica (kod proveren u rasporedu pre keša)
  home.ts                     getHomeRounds(), getPlayerOfTheRound(), getHomeView() (traka i Featured iz
                              sezonskog unosa; game-v4 unosi poslednjeg kola dele se preko cache())
  gameCenter.ts               getGamePreview(): poređenje, rangovi, lideri, forma, međusobne, odsutni (samo iz sezonskog keša)
  standings.ts                getStandings(), getVenueStandings(), getStandingsViews(), getNextRound(), getTeamGames()
  rounds.ts                   kola, dani i utakmice kluba za /games; parametri provereni u rasporedu iz sezonskog keša
  mvp.ts                      getMonthRace(), getSeasonRace(): MVP rang liste (MVP zapis + sezonski keš)
  assemble.ts                 čiste funkcije: podaci sezone -> Player, Team, Coach (testovi)
  types.ts                    RosterEntry, SeasonData: oblik nezavisan od izvora
  previewSample.ts            uzorak igrača, utakmica, kola i MVP meseci za preview build (testovi)
  seasonCache.ts             kompaktan oblik season unosa u kešu i nazad (testovi)

lib/euroleague/               sve što zna za EuroLeague API (koriste ga sync i health)
  config.ts                   URL, sezona, trajanje keša
  client.ts                   jedini fetch ka API-ju (keš + Zod validacija)
  schemas.ts                  Zod šeme: oblik odgovora API-ja
  types.ts                    naši tipovi: Player, Team, SeasonAverages
  mappers.ts                  imena kluba -> TeamSummary (kratka imena)
  format.ts                   formatiranje imena, brojeva, godina

lib/stats/                    proseci, forma, tabela, lideri, detaljne tabele igrača,
                              teamSeason (timovi po utakmici + rang u ligi), gameCenter (forma, lideri, team stats),
                              mvp (indeks, minimum utakmica), mvpMonths (ručna mapa mesec → kola),
                              playerView (profil igrača: rang u ligi top 30, Per 36, splitovi i vs top 6, filteri game log-a),
                              teamView (stranica kluba: linija igrača samo za klub, transferi, lideri kluba,
                              rang kluba "#7 / 20", rekordi i niz, splitovi po terenu, protivniku,
                              razlici, produžecima, formi i mesecu),
                              standingsView (pogledi tabele: games behind, mesečni rekordi, rekordi po razlici, nizovi)
                              (čiste funkcije, testovi)
  pbp/                        play-by-play: parsiranje, petorke i +/-, šutevi, periodi i clutch,
                              provera prema box score-u (puni ga sync, stranice ga još ne čitaju)

lib/db/                       baza (Neon Postgres, Drizzle)
  schema.ts                   tabele: clubs, people, roster_stints, games, player_game_stats, sync_runs, history_games,
                              game_pbp, shots, player_game_periods (play-by-play, puni ih sync)
  client.ts                   getDb() preko Neon HTTP drajvera (pooled konekcija)
  queries.ts                  cela sezona kao jedan keširan zapis + sve utakmice jednog igrača (zapis po igraču), tag "db"
  health.ts                   provera: poslednji ok sync mlađi od 36 h
  history.ts                  H2H istorija prošlih sezona kao jedan keširan zapis, tag "history"
lib/sync/                     sync API -> baza
  rows.ts                     čisto mapiranje API -> red baze i pravila šta se sinhronizuje (testovi)
  run.ts                      runSync(): klubovi, rosteri, raspored, box score-ovi, play-by-play
  pbp.ts, pbpRows.ts          play-by-play: do 12 utakmica po sync-u (uveče 2), jedno osvežavanje posle 14 h od
                              početka; loši podaci se ne upisuju i ne obaraju sync (pbpRows je čist deo, testovi)
  upsert.ts                   upsert koji menja samo izmenjene redove + pravilo za keš (testovi)
lib/images/cdnLoader.ts       next/image loader: CDN (imgproxy) menja veličinu, ne Vercel (testovi)
app/api/cron/sync/route.ts    GET, zaštićen sa CRON_SECRET; poziva ga Vercel Schedules (i ručni workflow)
app/api/cron/sync-evening/    isto, lagani sync na 15 min uveče (samo kad ima utakmica)
app/api/live/route.ts         GET bez parametara: rezultat, četvrtina i sat svih utakmica uživo (lib/live/)
app/api/live/game/[code]/     GET: stanje + box score uživo jedne utakmice (Header + Boxscore); stranica utakmice ga zove umesto /api/live
scripts/last-sync.mjs         npm run db:last-sync
scripts/backfill-history.mjs  npm run db:backfill-history (čist deo: history-rows.mjs, testovi)
scripts/backfill-pbp.ts       npm run db:backfill-pbp (preko tsx, isti kod kao sync: lib/sync/pbp.ts)
scripts/screenshots.mjs       npm run shots (čist deo: shots-pages.mjs sa listom stranica, testovi)
scripts/vercel-ignore.mjs     Vercel Ignored Build Step (vercel.json ignoreCommand): ne gradi dependabot/*
                              grane (čist deo: build-filter.mjs, testovi)
drizzle/                      SQL migracije (generiše ih drizzle-kit, idu u git)
```

**Tok podataka:** EuroLeague API → sync (`lib/sync`, Zod validacija) → Neon baza → `lib/db/queries.ts` (jedan keširan zapis za celu sezonu; detaljne tabele igrača čitaju poseban mali zapis po igraču) → `lib/data` (pretvaranje u naš model) → serverska stranica → klijentske komponente samo za interakciju (filteri, accordion, animacije).

**Pravila:**

- Stranice su serverske komponente i one pribavljaju podatke. `"use client"` stavljamo samo gde treba stanje ili browser API.
- Komponente koriste tipove iz `types.ts`, nikad oblik API-ja direktno.
- Boje i fontovi dolaze iz tokena u `globals.css` (`bg-paper`, `text-accent-ink`, `font-display`...), a ne iz hex vrednosti.
- Narandžasta `accent` je za površine i linije; za narandžasti tekst na beloj koristi se `accent-ink` (AA kontrast).
- Fontovi: Barlow Condensed za naslove, imena i brojeve, Barlow za tekst (`next/font/local`, woff2 u `app/fonts/`, latin + latin-ext, bez Google Fonts poziva). Svetla i tamna tema: tokeni u `app/globals.css`, prekidač u navbaru.

## Izvor podataka

Zvanični EuroLeague API (`api-live.euroleague.net`). Sajt ga ne čita direktno: sync ga prepisuje u bazu, a stranice čitaju bazu (vidi „Baza i sync“).

Izuzetak je rezultat uživo: `/api/live` čita `live.euroleague.net/api/Header` za utakmice koje su po bazi uživo (`isLiveAt`), bez Next keša (`no-store`, memo u memoriji 15 s, posle 429 pauza ≥ 2 min). Odgovor kešira Vercel CDN (`s-maxage=30, stale-while-revalidate=15`: najstarija kopija ima 45 s; nema utakmica → 300 ako sledeća počinje za ≤ 2 h, inače 1800, da bot ne budi Neon; greška → 120, poslednji dobar rezultat), pa broj posetilaca ne menja broj poziva API-ja. Browser (`useLiveScore`) pita samo dok je utakmica uživo po njegovom satu i tab vidljiv: 30 s ± 3 s, 2 min kad su sve završene, stop kad su sve `final`. Stranice ostaju statične; rezultat iz baze stiže sa sync-om posle utakmice: kad utakmica na stranici postane `final`, `LiveFinalRefresh` (u root layout-u) radi `router.refresh()` 2, 6, 12 i 20 min posle toga, dok stranica ne dobije `played`. "Final" je isti tekst za `ended` i `final`. Stanje uživo piše "4th · 03:06" (u Barlow Condensed "Q4" liči na "04"), a "Q1"–"Q4" ostaje samo u tabeli poena po četvrtinama (`PeriodText`). CDN kopije nisu iste starosti, pa browser odbija odgovor stariji od prikazanog (`newerSnapshot`: raniji trenutak ili manje poena), osim ako server 60 s ostane pri njemu (poništen koš, vraćeno vreme). Do prvog odgovora stoji skeleton, a posle 10 s bez odgovora "Live score unavailable right now" (`useLiveView`).

**Isključivanje:** `LIVE_SCORES=off` (Vercel → Settings → Environment Variables, pa Redeploy): obe live rute odmah vraćaju `{ games: [], off: true }` / `{ off: true }` (`s-maxage=1800`) bez baze i API-ja, browser prestaje da pita i umesto rezultata piše "Live score unavailable right now".

Na stranici utakmice browser umesto `/api/live` zove `/api/live/game/[code]` (jedan zahtev po ciklusu): Header i Boxscore paralelno, isti memo/back-off/Cache-Control. Šifra koja po bazi nije uživo → 404 bez poziva API-ja (30 ako ta utakmica počinje za ≤ 10 min, 300 ako neka počinje za ≤ 2 h, inače 1800). Rezultat po timu je veći od Header i Boxscore zbira (`mergeLiveScore`, ta dva se keširaju odvojeno), sat i period samo iz Header-a. Dok je utakmica uživo pojavljuje se tab "Box score" (`LiveGameTabs`, `LiveBoxScore`: iste tabele kao za odigranu, imena i slike iz season podataka po `personCode`, zelena tačka = na terenu). Kad sync upiše `played`, stranica se renderuje iz baze.

| Endpoint                                                      | Sadržaj                                        |
| ------------------------------------------------------------- | ---------------------------------------------- |
| `GET /v2/competitions/E/seasons/{season}/clubs`               | klubovi                                        |
| `GET /v2/competitions/E/seasons/{season}/clubs/{code}/people` | roster kluba (`J` = igrač, `E` = trener)       |
| `GET /v2/competitions/E/seasons/{season}/games`               | raspored i rezultati                           |
| `GET /v3/competitions/E/seasons/{season}/games/{code}/stats`  | box score utakmice (iz njega računamo proseke) |

## Baza i sync

Stranice čitaju bazu. Cela sezona (klubovi, rosteri, raspored, zbirovi po igraču i
klubu izračunati u SQL-u, sastavi timova na poslednjoj utakmici) se čita u jedan
zapis keša (`lib/db/queries.ts`, ključ `season-db-v10`, tag `"db"`), pa ~650 stranica ne šalje svaka svoje
upite. Zapis je sačuvan kompaktno (`lib/data/seasonCache.ts`: klubovi po šifri, duge liste kao
tabele, ~160 KB umesto ~513 KB), jer Vercel svako čitanje keša naplaćuje u jedinicama od 8 KB,
a svaki render stranice ga čita; `getSeason` ga vraća u pun oblik. Sirove box linije nisu u tom zapisu (Next ne kešira zapis veći od 2 MB);
forma, game log i tabele statistike čitaju mali zapis po igraču
(`getPlayerGamesFromDb`), a stranica utakmice mali zapis po utakmici
(`getGameFromDb`, ~10 KB, ključ `game-v4`: uz box score i dvorana,
gledaoci, kapacitet i sudije za sekciju "Match information"). MVP trka čita jedan
mali zapis (`getMvpFromDb`, ključ `mvp-v1`, ~60 KB posle 14 kola): zbirovi po
igraču, klubu i MVP mesecu iz jednog SQL upita, samo regularni deo. Zapisi nemaju vremenski istek: osvežavaju se **samo** kad
sync stvarno nešto promeni u bazi (`revalidateTag`): sledeći posetilac još dobije
staru stranicu, a nova se pravi u pozadini. Svaki promašaj keša je jedan upis u
Vercel Runtime Cache (ograničen na Hobby planu), pa sync bez promena ne dira keš.
Promašaji se vide u logu kao `[cache-miss] season <KB>` / `[cache-miss] player-games <code>` /
`[cache-miss] game <code> <KB>` / `[cache-miss] mvp <rows> <KB>`.

- **Šta se čuva:** klubovi, osobe (igrači i treneri), ugovori klub–osoba po
  sezoni (`roster_stints`, odatle istorija transfera), raspored i kompletan box
  score po igraču po utakmici (2FG/3FG/FT, OREB/DREB, AST, STL, TO, BLK za i
  protiv, faulovi napravljeni i dobijeni, +/-, PIR, sekunde). Čuvamo brojeve, a
  procente i proseke računamo (proseci samo iz utakmica sa `seconds > 0`).
- **Kad:** Vercel Schedules (`vercel.json`, beta): uveče svakog sata 18:05–23:05
  UTC i jednom u 04:00 UTC pun sync (`/api/cron/sync`), plus na 15 min
  18:00–23:00 UTC lagani večernji (`/api/cron/sync-evening`), `GET` sa
  `Authorization: Bearer $CRON_SECRET`. Na Hobby planu svako pokretanje kreće u
  prozoru od 15 min posle zadatog vremena. Ručno: dugme "Run workflow" u
  `.github/workflows/sync.yml` (secret `CRON_SECRET`).
- **Večernji sync:** prvo samo raspored sa API-ja; ako nijedna utakmica nije
  počela u poslednjih 6 h (ili počela u poslednjih 48 h a još nije `played`,
  `lib/sync/evening.ts`), staje bez ijednog upita u bazu (`skipped: "no-games"`).
  Inače: raspored + box score-ovi iz poslednjih 6 h, bez klubova i rostera.
  Rezultat je na sajtu obično 15–25 min posle kraja utakmice.
- **Jedan sync u isto vreme:** delimični jedinstveni indeks
  `sync_runs_one_running` dozvoljava jedan red `running`; drugi sync dobije
  `skipped: "overlap"`. `running` red stariji od 5 min (pokretanje koje je palo)
  se označi kao `failed` (`stale`).
- **Health:** `/api/health` vraća 503 i kad poslednji `ok` sync nije mlađi od 36 h.
  Iz terminala: `npm run db:last-sync`.
- **Analitika:** Vercel Web Analytics (`<Analytics />` u `app/layout.tsx`), samo
  pregledi stranica, bez custom događaja i bez kolačića; Hobby plan, 50k događaja
  mesečno. Skripta (`/_vercel/insights/script.js`) postoji samo na Vercel-u.
- **Šta radi:** upsert klubova, rostera i rasporeda, pa box score za odigrane
  utakmice koje još nisu u bazi ili su iz poslednja 3 dana. Utakmica koja nije
  odigrana se nikad ne upisuje. Upsert menja red samo ako se neka vrednost
  razlikuje (`IS DISTINCT FROM`, `lib/sync/upsert.ts`), a `RETURNING` vraća
  samo ubačene/izmenjene redove; njihov broj je `rows_changed`. Keš se poništava
  samo kad je `rows_changed > 0` (`cache_invalidated`). Svako pokretanje je
  zapisano u `sync_runs`.
  Pokretanje dva puta zaredom ne pravi duplikate.
- **Zagrevanje posle sync-a:** `revalidateTag("db", "max")` je
  stale-while-revalidate: prvi zahtev po stranici dobije staru verziju i tek on
  pokrene novu. Zato cron ruta, kad je sync poništio keš, posle odgovora
  (`after()`; Next primenjuje `revalidateTag` tek kad handler vrati odgovor)
  sama zatraži najviše **60** strana (`lib/sync/warm.ts`): globalne (`/`,
  `/games`, `/standings`, `/stats`, `/players`, `/teams`, kolo i dan promenjenih
  utakmica, `/mvp` i njegov mesec), pa promenjene utakmice, pa najviše **10**
  neodigranih utakmica sa tip-offom u narednih 24 h (`warmUpcomingCodes`,
  `lib/data/prerender.ts`: njihove stranice se više ne prave sve pri build-u),
  pa klubove promenjenih utakmica i igrače kojima se red promenio i koji su
  igrali (`seconds > 0`). Prvo čeka da
  `/` bude `STALE` pa svež (sezonski zapis ponovo napunjen), isto za `/mvp`,
  pa ostale po 3 odjednom (`lib/sync/warmPages.ts`). Traje ~10–20 s. Samo na
  production. U logu:
  `[warm] warmed=48 failed=0 ms=14200 units≈1080 (global 10/200, mvp 2/56, game 3/66, club 6/120, player 27/621)`:
  vrste kao strane/jedinice, gde je `units` **procena** Runtime Cache čitanja
  (jedinice od 8 KB: globalna 20, MVP 28, utakmica 22, klub 20, igrač 23);
  prava cena je na Vercel → Usage. JSON odgovor rute ima `touched` (promenjene
  utakmice i igrači) i `warm`: `scheduled`, `off` ili `skipped` (nema promena,
  nije production). Rezultat zagrevanja se upisuje i u `sync_runs` (`warmed`,
  `warm_failed`, `warm_units`, `warm_ms`; NULL = nije bilo zagrevanja), jer
  Hobby čuva runtime logove samo 1 h; `npm run db:last-sync` ga prikazuje.
  **Isključivanje:** env promenljiva `WARM_PAGES=off` (Vercel → Settings →
  Environment Variables, Production). Vercel je primenjuje tek na novom
  deploymentu: posle izmene Deployments → poslednji production → **Redeploy**
  (bez commit-a). Bez promenljive (ili bilo koja druga vrednost) zagrevanje radi.
  U browseru: `experimental.staleTimes.static = 30` (`next.config.ts`), pa otvoren
  tab prefetch-ovane strane drži najviše 30 s umesto 5 min.
- **Istorija (H2H):** rezultati prošlih sezona su u posebnoj tabeli
  `history_games` (bez FK na `clubs`, stari klubovi tamo ne postoje). Puni je
  samo `npm run db:backfill-history`, jedan API poziv po sezoni, idempotentno;
  sync je ne dira. Stranica utakmice čita mali zapis keša za svoj par klubova
  (`lib/db/history.ts`, ključ `h2h-history-v2` + sezona + par, ~1 KB: bilans i
  poslednjih 10, upit samo za taj par) sa **posebnim tagom `"history"`**, pa ga
  `revalidateTag("db")` posle sync-a ne briše. Ova sezona se dodaje iz
  sezonskog zapisa. Šifra kluba je identitet kroz sezone, osim izuzetaka u
  `CLUB_ALIASES` (`lib/stats/h2h.ts`): `ULK` do 2005-06 je Ülkerspor, ne
  Fenerbahçe. Na kraju sezone: `npm run db:backfill-history -- E2026`, pa
  promena `EUROLEAGUE_SEASON` (novi ključ keša).
- **Ručno pokretanje (lokalno, DEV baza):** sync na `localhost:3000` piše u bazu
  iz `.env.local`, dakle u dev. U PowerShell-u, jedna komanda po liniji:

  ```powershell
  npm run dev
  # u drugom terminalu (CRON_SECRET iz .env.local):
  curl.exe -H "Authorization: Bearer <CRON_SECRET>" http://localhost:3000/api/cron/sync
  npm run db:last-sync
  ```

  `curl.exe`, ne `curl`: u Windows PowerShell 5 `curl` je alias za
  `Invoke-WebRequest` i ne razume `-H`. Prazna dev baza se puni redom:
  `npm run db:migrate`, sync iznad, pa `npm run db:backfill-history`. Vercel
  Schedules rade samo na produkciji, pa se dev baza osvežava samo ručno;
  `/api/health` na Preview-u zato može da vrati 503 (poslednji sync stariji od 36 h).

## Rad sa Claude Code

`CLAUDE.md`, `.claude/rules/` i `docs/HISTORY.md` opisuju projekat, pravila i odluke, pa svaka nova sesija u terminalu odmah zna kontekst. `.claude/settings.json` određuje šta Claude sme da pokreće bez pitanja (provere), šta uvek pita (`git push`, instalacija paketa) i šta je zabranjeno (čitanje `.env.local`, `push --force`).

## Plan

- [x] Živi podaci iz zvaničnog API-ja
- [x] Prave rute: hub, igrači, profil, timovi
- [x] Forma: PIR po kolima, prozor 3/5/10, poređenje sa sezonom
- [x] Tabela lige, rezultati i raspored po klubu
- [x] Baza + noćna sinhronizacija (istorija, transferi)
- [x] Sajt čita iz baze; češći sync uveče (Vercel Schedules)
- [ ] Fantasy: optimalan tim za zadati budžet

## Forma

Prosek PIR-a u poslednjih N odigranih utakmica (podrazumevano 5) poredi se sa prosekom sezone. Igrač je **In form** ili **Cold** kad je razlika najmanje 15% proseka, a ne manje od 1 PIR (poređenje na jednoj decimali, kao na ekranu). Utakmice na kojima nije ulazio u igru se ne računaju.

Kartica Form pokazuje stubić PIR-a za svaku od poslednjih 3/5/10 utakmica (link na utakmicu) sa crtom proseka sezone. Grafikon "PIR through the season" (`lib/stats/formRounds.ts`, iz postojećeg sezonskog keša): linija sa tačkom za svaku odigranu utakmicu (tačka je link), prekinuta gde nije igrao; **DNP** kad je njegov klub igrao bez njega, **—** kad u tom kolu nije bio u klubu (stigao kasnije ili otišao). Istaknuti brojevi se jednom odbroje kad uđu u ekran (`components/ui/CountUp.tsx`); u HTML-u je uvek pravi broj.

## Odakle dolaze brojke

- **Roster i treneri** se uzimaju klub po klub. Endpoint za celu sezonu vraća samo jednu stranicu rezultata i preskače igrače.
- **Proseci i forma** se računaju iz box score-a svake odigrane utakmice: zbirove sabira baza, a proseke i procente `lib/stats/aggregate.ts`. Endpoint sa gotovim prosecima izostavlja neke igrače koji su igrali.
- **„Missed last game“**: stalni član sastava svog sadašnjeg kluba (bio u sastavu na bar pola utakmica tog kluba od početka ugovora) koji nije bio u sastavu od 12 igrača na poslednjoj utakmici. Bivši klub se ne gleda: posle transfera igrača nema u sastavu starog kluba, ali to nije propuštena utakmica. Igrači sa kraja klupe se ne označavaju. API ne kaže razlog (povreda, bolest, odluka trenera), pa ne pišemo „povređen“.
- **„Out since <datum>“**: igrač koji je bar jednom bio u sastavu sadašnjeg kluba, bio stalni član do tada, a onda ga nema u sastavu 3 ili više uzastopnih utakmica tog kluba. Datum je prva propuštena utakmica. Zamenjuje „Missed last game“ (jedna oznaka, ne dve).
- **„Career this season“ i „Transferred“**: iz ugovora u `roster_stints` (već u sezonskom kešu); vremenska linija se prikazuje samo igraču koji je ove sezone bio u bar dva kluba.
- **Boje klubova** API ne vraća; ručno su upisane u `lib/euroleague/clubColors.ts`.
- **Slike** (fotografije i grbovi) dolaze sa EuroLeague CDN-ova (`media-cdn.cortextech.io`, `media-cdn.incrowdsports.com`), koji su iza imgproxy-ja. `lib/images/cdnLoader.ts` traži od CDN-a tačnu širinu u WebP-u (`?width=…&quality=75&format=webp`), pa Vercel Image Optimization nije potreban. Ako CDN ikad prestane da poštuje parametre, vraća original: slika je i dalje oštra, samo teža.

## Kako se stranice prave

Stranice se prave **unapred pri build-u** (`generateStaticParams`) i osvežavaju u pozadini posle sync-a koji je promenio podatke (ISR, bez vremenskog isteka). Izuzetak su utakmice i igrači, jer je build sa svim stranicama punio Vercel Deployment Storage (~1,8 MB po utakmici, ~0,5 MB po igraču): production build pravi samo utakmice iz poslednja 2 odigrana kola, sledećeg kola i svaku neodigranu sa tip-offom u narednih 72 h, i 100 igrača sa najviše minuta (`lib/data/prerender.ts`). Ostale (`dynamicParams` uključen) se renderuju pri prvoj poseti (~1–3 s) i od tada se keširaju kao i sve ostalo; zagrevanje posle sync-a pravi i utakmice narednih 24 h. Preview build (Vercel `VERCEL_ENV=preview`) pravi samo uzorak od 20 igrača, 20 utakmica, 3 kola i 3 MVP meseca (`lib/data/previewSample.ts`), ostali se tamo renderuju pri prvoj poseti; stranice klubova se prave sve, jer imaju `dynamicParams = false` (nepoznat klub je 404 bez čitanja keša). Kad stranica jednom postoji, posetilac uvek dobija gotovu; ako osvežavanje ne uspe (npr. baza ne odgovara), ostaje prethodna verzija umesto greške. Zato stranice ne čitaju `searchParams` na serveru: tabovi kluba su posebne putanje, a dugme "Back" (`BackButton`) odlučuje u browseru: ako je prethodna stranica u kartici naša, radi kao "nazad" (`router.back()`), inače vodi na podrazumevanu listu.
