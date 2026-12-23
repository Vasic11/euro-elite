import { z } from "zod";

/**
 * Zod šeme opisuju oblik odgovora EuroLeague API-ja.
 *
 * Zašto ne samo TypeScript tipovi? Tipovi postoje samo dok se kod kompajlira.
 * Odgovor sa spoljnog API-ja stiže tek u toku rada aplikacije i može da se promeni
 * bez najave. Zod proverava podatke u trenutku kad stignu, pa ako se nešto promeni,
 * dobijemo jasnu grešku na jednom mestu umesto `undefined` duboko u UI-ju.
 *
 * Šeme navode samo polja koja koristimo. Ostala polja Zod podrazumevano odbacuje.
 */

const imagesSchema = z.record(z.string(), z.string()).nullish();

export const clubSchema = z.object({
  code: z.string(),
  name: z.string(),
  abbreviatedName: z.string().nullish(),
  editorialName: z.string().nullish(),
  tvCode: z.string().nullish(),
  images: imagesSchema,
});

const countrySchema = z
  .object({
    code: z.string(),
    name: z.string(),
  })
  .nullish();

/** Jedan red iz /v2/.../people: osoba vezana za klub (igrač, trener, lekar...). */
export const personEntrySchema = z.object({
  /** "J" = igrač, "E" = trener, "A" = pomoćni trener, ostalo = osoblje */
  type: z.string(),
  active: z.boolean(),
  /** Datum kad je igrač došao u klub: ako ima više aktivnih zapisa, važi najnoviji. */
  startDate: z.string().nullish(),
  dorsal: z.string().nullish(),
  /** 1 = Guard, 2 = Forward, 3 = Center */
  position: z.number().nullish(),
  positionName: z.string().nullish(),
  lastTeam: z.string().nullish(),
  images: imagesSchema,
  person: z.object({
    code: z.string(),
    name: z.string(),
    jerseyName: z.string().nullish(),
    country: countrySchema,
    height: z.number().nullish(),
    weight: z.number().nullish(),
    birthDate: z.string().nullish(),
  }),
  club: clubSchema,
});

export const clubsResponseSchema = z.object({
  data: z.array(clubSchema),
});

export type Club = z.infer<typeof clubSchema>;
export type PersonEntry = z.infer<typeof personEntrySchema>;

/** /v2/.../clubs/{code}/people vraća niz (bez omotača "data"). */
export const clubPeopleResponseSchema = z.array(personEntrySchema);

const scheduleSideSchema = z.object({ club: clubSchema, score: z.number() });

/** Jedna utakmica iz /v2/.../games (raspored i rezultati). */
export const scheduleGameSchema = z.object({
  gameCode: z.number(),
  round: z.number(),
  played: z.boolean(),
  utcDate: z.string(),
  local: scheduleSideSchema,
  road: scheduleSideSchema,
});

export const scheduleResponseSchema = z.object({
  data: z.array(scheduleGameSchema),
});

/** Jedan igrač u box score-u (/v3/.../games/{code}/stats). PIR = valuation. */
const boxScoreStatsSchema = z.object({
  timePlayed: z.number(),
  valuation: z.number(),
  points: z.number(),
  fieldGoalsMade2: z.number(),
  fieldGoalsAttempted2: z.number(),
  fieldGoalsMade3: z.number(),
  fieldGoalsAttempted3: z.number(),
  freeThrowsMade: z.number(),
  freeThrowsAttempted: z.number(),
  totalRebounds: z.number(),
  assistances: z.number(),
  steals: z.number(),
  blocksFavour: z.number(),
  turnovers: z.number(),
  startFive: z.boolean().nullish(),
});

const boxScorePlayerSchema = z.object({
  player: z.object({ person: z.object({ code: z.string() }) }),
  stats: boxScoreStatsSchema,
});

export const boxScoreResponseSchema = z.object({
  local: z.object({ players: z.array(boxScorePlayerSchema) }),
  road: z.object({ players: z.array(boxScorePlayerSchema) }),
});

export type ScheduleGameDto = z.infer<typeof scheduleGameSchema>;
export type BoxScoreDto = z.infer<typeof boxScoreResponseSchema>;

/*
 * Šeme za noćni sync u bazu. Proširuju gornje šeme (`.extend`), a gornje ostaju
 * kakve jesu: ako API izbaci neko od novih polja, pada samo sync (i pokuša opet
 * sledeći put), a sajt koji danas čita API direktno nastavlja da radi.
 *
 * Polja su obavezna tamo gde ih je API vratio u svih 130 box score-ova i 982
 * stavke rostera sezone 2026-27 (provereno 24.11.2026); nullish gde baza i
 * dozvoljava prazno.
 */

/** Poeni po četvrtinama; `extraPeriods` je mapa { "1": 14, "2": 9 } za produžetke. */
const partialsSchema = z
  .object({
    partials1: z.number(),
    partials2: z.number(),
    partials3: z.number(),
    partials4: z.number(),
    extraPeriods: z.record(z.string(), z.number()).nullish(),
  })
  .nullish();

const syncScheduleSideSchema = scheduleSideSchema.extend({ partials: partialsSchema });

/**
 * Sudija: ime je "PREZIME, IME", ponekad bez razmaka posle zareza ili sa
 * razmakom viška ("PUKL,SASA", "HORDOV, TOMISLAV "). null dok ih liga ne objavi.
 */
const refereeSchema = z.object({ name: z.string() }).nullish();

export const syncScheduleGameSchema = scheduleGameSchema.extend({
  phaseType: z.object({ code: z.string() }),
  local: syncScheduleSideSchema,
  road: syncScheduleSideSchema,
  venue: z
    .object({ name: z.string().nullish(), capacity: z.number().nullish() })
    .nullish(),
  audience: z.number().nullish(),
  referee1: refereeSchema,
  referee2: refereeSchema,
  referee3: refereeSchema,
  referee4: refereeSchema,
});

export const syncScheduleResponseSchema = z.object({
  data: z.array(syncScheduleGameSchema),
});

export const syncPersonEntrySchema = personEntrySchema.extend({
  /** Kraj ugovora, ili datum odlaska ako je `active: false`. */
  endDate: z.string().nullish(),
});

export const syncClubPeopleResponseSchema = z.array(syncPersonEntrySchema);

const syncBoxScorePlayerSchema = z.object({
  player: z.object({
    // Osoba iz box score-a: sync je upisuje u `people` pre statistike, da spoljni
    // ključ ne pukne za igrača kog nema u rosteru.
    person: personEntrySchema.shape.person,
  }),
  stats: boxScoreStatsSchema.extend({
    dorsal: z.number().nullish(),
    offensiveRebounds: z.number(),
    defensiveRebounds: z.number(),
    blocksAgainst: z.number(),
    /** Pravopis iz API-ja ("Commited"). */
    foulsCommited: z.number(),
    foulsReceived: z.number(),
    plusMinus: z.number(),
  }),
});

const syncBoxScoreSideSchema = z.object({ players: z.array(syncBoxScorePlayerSchema) });

export const syncBoxScoreResponseSchema = z.object({
  local: syncBoxScoreSideSchema,
  road: syncBoxScoreSideSchema,
});

/*
 * Live endpoints on `https://live.euroleague.net/api/<Name>` (not on api-live).
 * Shapes checked against the recordings in fixtures/live/144 and fixtures/live/176.
 * Before tip-off they answer 200 with an empty body: use `parseLiveBody`, never
 * `JSON.parse` directly. Team and player codes come space-padded ("IST       ").
 */

/** A number the API sends as a string ("37") in Header. */
const numericString = z
  .string()
  .regex(/^\s*\d+\s*$/)
  .transform(Number);

/** `live.euroleague.net/api/Header`: score, period and clock. Team A is the home team. */
export const liveHeaderSchema = z.object({
  Live: z.boolean(),
  /** "1".."4" while a quarter is on (overtime probably "5"…, never recorded), "" in breaks. */
  Quarter: z.string(),
  /** "mm:ss" left in the period; null before tip-off, "" at the start of a period. */
  RemainingPartialTime: z.string().nullable(),
  /** Game time played, "mm:00" (whole minutes): exactly 10:00, 20:00… in breaks. */
  GameTime: z.string(),
  CodeTeamA: z.string(),
  CodeTeamB: z.string(),
  ScoreA: numericString,
  ScoreB: numericString,
  /** Cumulative: ScoreQuarter2A is the home score after Q2; quarters not started are 0. */
  ScoreQuarter1A: z.number(),
  ScoreQuarter2A: z.number(),
  ScoreQuarter3A: z.number(),
  ScoreQuarter4A: z.number(),
  ScoreQuarter1B: z.number(),
  ScoreQuarter2B: z.number(),
  ScoreQuarter3B: z.number(),
  ScoreQuarter4B: z.number(),
});

const livePlayerStatsSchema = z.object({
  /** "P013431   ": trim and drop the "P" for our person code. */
  Player_ID: z.string(),
  IsStarter: z.number(),
  /** 1 while the player is on the court. */
  IsPlaying: z.number(),
  Team: z.string(),
  Dorsal: z.string(),
  /** "SURNAME, NAME" */
  Player: z.string(),
  /** "mm:ss", or "DNP" for a player who did not play. */
  Minutes: z.string().nullable(),
  Points: z.number(),
  FieldGoalsMade2: z.number(),
  FieldGoalsAttempted2: z.number(),
  FieldGoalsMade3: z.number(),
  FieldGoalsAttempted3: z.number(),
  FreeThrowsMade: z.number(),
  FreeThrowsAttempted: z.number(),
  OffensiveRebounds: z.number(),
  DefensiveRebounds: z.number(),
  TotalRebounds: z.number(),
  Assistances: z.number(),
  Steals: z.number(),
  Turnovers: z.number(),
  BlocksFavour: z.number(),
  BlocksAgainst: z.number(),
  /** API spelling. Technical and flagrant fouls are NOT counted here (v3 counts them). */
  FoulsCommited: z.number(),
  FoulsReceived: z.number(),
  /** PIR; one point higher than v3 for each technical/flagrant foul. */
  Valuation: z.number(),
  Plusminus: z.number(),
});

/** `live.euroleague.net/api/Boxscore`: the box score while the game is on. */
export const liveBoxscoreSchema = z.object({
  Live: z.boolean(),
  /** Points scored in each quarter (not cumulative), home first. */
  ByQuarter: z.array(
    z.object({
      Team: z.string(),
      Quarter1: z.number(),
      Quarter2: z.number(),
      Quarter3: z.number(),
      Quarter4: z.number(),
    }),
  ),
  /** Home team first, then away. */
  Stats: z.array(
    z.object({
      Team: z.string(),
      PlayersStats: z.array(livePlayerStatsSchema),
      totr: z.object({ Points: z.number() }),
    }),
  ),
});

const playSchema = z.object({
  /** Joins with `NUM_ANOT` in Points. NOT the order of plays: it jumps back when a play is added later. */
  NUMBEROFPLAY: z.number(),
  /** Space-padded, blank for plays without a team (begin/end of a period). */
  CODETEAM: z.string(),
  /** "P013363   ", blank for team plays (team rebound, timeout). */
  PLAYER_ID: z.string(),
  /** "SARIC, DARIO", the same style as `people.name`; null for team plays. */
  PLAYER: z.string().nullable(),
  PLAYTYPE: z.string(),
  /** Time LEFT in the period, "mm:ss"; "" on BP, EP and EG. */
  MARKERTIME: z.string().nullable(),
  /** Score after a basket, null on every other play and while the team still has 0. */
  POINTS_A: z.number().nullable(),
  POINTS_B: z.number().nullable(),
});

const periodPlaysSchema = z.array(playSchema).nullish();

/** `live.euroleague.net/api/PlayByPlay`: every play, one list per period. Team A is home. */
export const playByPlaySchema = z.object({
  CodeTeamA: z.string(),
  CodeTeamB: z.string(),
  FirstQuarter: periodPlaysSchema,
  SecondQuarter: periodPlaysSchema,
  ThirdQuarter: periodPlaysSchema,
  /** API spelling. */
  ForthQuarter: periodPlaysSchema,
  /** All overtimes in one list. */
  ExtraTime: periodPlaysSchema,
});

const flagSchema = z.enum(["0", "1"]).transform((value) => value === "1");

/** `live.euroleague.net/api/Points`: field goal attempts plus made free throws. */
export const pointsSchema = z.object({
  Rows: z.array(
    z.object({
      NUM_ANOT: z.number(),
      ID_PLAYER: z.string(),
      /** "2FGM", "2FGA" (missed), "3FGM", "3FGA", "FTM". */
      ID_ACTION: z.string(),
      /** Centimeters from the rim, Y towards midcourt; (-1, -1) on free throws. */
      COORD_X: z.number(),
      COORD_Y: z.number(),
      FASTBREAK: flagSchema,
      SECOND_CHANCE: flagSchema,
      POINTS_OFF_TURNOVER: flagSchema,
    }),
  ),
});

export type PlayByPlayDto = z.infer<typeof playByPlaySchema>;
export type PointsDto = z.infer<typeof pointsSchema>;
export type LiveHeaderDto = z.infer<typeof liveHeaderSchema>;
export type LiveBoxscoreDto = z.infer<typeof liveBoxscoreSchema>;
export type LivePlayerStatsDto = z.infer<typeof livePlayerStatsSchema>;

/**
 * Parses a live endpoint's body: null for the empty body sent before tip-off,
 * otherwise the schema's result (throws on JSON that does not match).
 */
export function parseLiveBody<TSchema extends z.ZodType>(
  text: string,
  schema: TSchema,
): z.infer<TSchema> | null {
  if (!text.trim()) return null;
  return schema.parse(JSON.parse(text));
}

export type SyncScheduleGameDto = z.infer<typeof syncScheduleGameSchema>;
export type SyncPersonEntryDto = z.infer<typeof syncPersonEntrySchema>;
export type SyncBoxScoreDto = z.infer<typeof syncBoxScoreResponseSchema>;
