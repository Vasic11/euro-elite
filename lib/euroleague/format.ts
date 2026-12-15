import { DISPLAY_TIME_ZONE } from "./config";
import type { Position } from "./types";

/**
 * API vraća imena kao "PREZIME, IME" velikim slovima.
 * Pretvaramo u "Ime Prezime": "DE COLO, NANDO" -> "Nando De Colo".
 */
export function formatPersonName(raw: string): string {
  const [last, first] = raw.split(",").map((part) => part.trim());
  const surname = withSuffix(titleCase(last));
  return first ? `${keepInitials(first, titleCase(first))} ${surname}` : surname;
}

/** Two-letter initials that have a vowel, so the rule below would miss them. */
const VOWEL_INITIALS = new Set(["AJ", "EJ", "OJ", "JA"]);

/**
 * The API writes every name in capitals, so "TJ" (initials, said letter by
 * letter) and "TY" (a name) look alike. A two-letter first name without a
 * vowel cannot be said as a word, so it is initials and stays in capitals:
 * "SHORTS, TJ" → "TJ Shorts", "CJ", "DJ"; "TY", "AL", "JO" stay names. With
 * dots ("T.J.") title case already keeps both capitals.
 */
function keepInitials(raw: string, titled: string): string {
  const rawWords = raw.split(/\s+/);
  return titled
    .split(/\s+/)
    .map((word, i) => {
      const source = rawWords[i] ?? "";
      const initials =
        /^\p{L}{2}$/u.test(source) &&
        source === source.toUpperCase() &&
        (!/[AEIOUY]/i.test(source) || VOWEL_INITIALS.has(source));
      return initials ? source : word;
    })
    .join(" ");
}

function titleCase(text: string): string {
  return text
    .toLowerCase()
    .replace(
      /(^|[\s\-'’.])(\p{L})/gu,
      (_, sep: string, ch: string) => sep + ch.toUpperCase(),
    );
}

/** Generational suffixes, after title case ("Iii" → "III", "Jr" → "Jr."). */
const SUFFIXES: Record<string, string> = {
  Ii: "II",
  Iii: "III",
  Iv: "IV",
  Jr: "Jr.",
  "Jr.": "Jr.",
  Sr: "Sr.",
  "Sr.": "Sr.",
};

/**
 * "Clark Iii" → "Clark III". Only the last word of a surname with at least
 * two words, so a one-word surname is never read as a suffix.
 */
function withSuffix(surname: string): string {
  const words = surname.split(/\s+/);
  const suffix = SUFFIXES[words.at(-1) ?? ""];
  if (words.length < 2 || !suffix) return surname;
  return [...words.slice(0, -1), suffix].join(" ");
}

/** Prosek sa jednom decimalom: 12.3456 -> "12.3". */
export function formatStat(value: number | undefined | null): string {
  return value == null ? "—" : value.toFixed(1);
}

export const POSITION_SHORT: Record<Position, string> = {
  Guard: "G",
  Forward: "F",
  Center: "C",
};

/** Godine na osnovu datuma rođenja ("1999-09-17T00:00:00"). */
export function ageFrom(birthDate: string | null): number | null {
  if (!birthDate) return null;
  const born = new Date(birthDate);
  if (Number.isNaN(born.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - born.getFullYear();
  const hadBirthday =
    now.getMonth() > born.getMonth() ||
    (now.getMonth() === born.getMonth() && now.getDate() >= born.getDate());
  if (!hadBirthday) age--;
  return age;
}

/**
 * Priprema tekst za pretragu: mala slova, bez kvačica.
 * "đ" nije slovo sa kvačicom u Unicode-u (NFD ga ne razlaže), pa ga menjamo ručno.
 * Ljudi ga kucaju kao "dj" ili "d", pa oba svodimo na "d". Pošto se isto pravilo
 * primenjuje i na ime i na upit, "djordjevic", "dordevic" i "Đorđević" se poklapaju.
 */
export function normalizeForSearch(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/đ/g, "d")
    .replace(/dj/g, "d");
}

/**
 * Deli ime na ime i prezime za prikaz u stilu "Sasha / VEZENKOV".
 * Prva reč je ime, ostatak prezime ("Nigel Hayes-Davis", "Nando De Colo" -> "De Colo").
 */
export function splitName(name: string): { first: string; last: string } {
  const space = name.indexOf(" ");
  if (space === -1) return { first: "", last: name };
  return { first: name.slice(0, space), last: name.slice(space + 1) };
}

export const POSITION_LABEL: Record<Position, string> = {
  Guard: "Guard",
  Forward: "Forward",
  Center: "Center",
};

/**
 * Formatira datum, ali mesec uvek sa tri slova. Novije ICU verzije za "en-GB"
 * pišu septembar kao "Sept", a svi ostali meseci imaju tri slova ("Sep" kao "Nov").
 */
export function formatWithShortMonth(
  format: Intl.DateTimeFormat,
  date: Date | number,
): string {
  return format
    .formatToParts(date)
    .map((p) => (p.type === "month" ? p.value.slice(0, 3) : p.value))
    .join("");
}

const gameDateFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: DISPLAY_TIME_ZONE,
});

/** "2026-11-24T18:00:00Z" -> "Tue 24 Nov, 19:00" (beogradsko vreme). */
export function formatGameDate(iso: string): string {
  return formatWithShortMonth(gameDateFormat, new Date(iso));
}

const dayKeyFormat = new Intl.DateTimeFormat("en-GB", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: DISPLAY_TIME_ZONE,
});

/**
 * The Belgrade calendar day of a moment as "yyyy-mm-dd", the key of the
 * games-by-date pages: a game at 23:30 UTC in winter is already the next day.
 */
export function dayKey(moment: string | Date): string {
  const parts = dayKeyFormat.formatToParts(new Date(moment));
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

const dayLabelFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

/** "2026-12-10" (a `dayKey`) -> "Thu 10 Dec". */
export function formatDayLabel(key: string): string {
  // Noon UTC of that day: the same calendar day in every time zone.
  return formatWithShortMonth(dayLabelFormat, new Date(`${key}T12:00:00Z`));
}

const timeFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: DISPLAY_TIME_ZONE,
});

/** "2026-12-10T19:30:00Z" -> "20:30" (Belgrade time). */
export function formatTime(iso: string): string {
  return timeFormat.format(new Date(iso));
}

const dayMonthFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: DISPLAY_TIME_ZONE,
});

/** "2026-10-02T18:00:00Z" -> "2 Oct" (beogradsko vreme), za kratke oznake. */
export function formatDayMonth(iso: string): string {
  return formatWithShortMonth(dayMonthFormat, new Date(iso));
}

/** 1 -> "1st", 2 -> "2nd", 3 -> "3rd", 11 -> "11th", 21 -> "21st". */
export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  const suffix: Record<number, string> = { 1: "st", 2: "nd", 3: "rd" };
  return `${n}${suffix[n % 10] ?? "th"}`;
}
