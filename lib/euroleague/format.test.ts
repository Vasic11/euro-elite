import { describe, expect, it } from "vitest";

import {
  dayKey,
  formatDayLabel,
  formatDayMonth,
  formatGameDate,
  formatTime,
  ordinal,
  formatPersonName,
  normalizeForSearch,
  splitName,
} from "./format";

describe("formatPersonName", () => {
  it('pretvara "PREZIME, IME" u "Ime Prezime"', () => {
    expect(formatPersonName("DE COLO, NANDO")).toBe("Nando De Colo");
  });

  it("zadržava srpska slova i crtice", () => {
    expect(formatPersonName("PETRUŠEV, FILIP")).toBe("Filip Petrušev");
    expect(formatPersonName("HAYES-DAVIS, NIGEL")).toBe("Nigel Hayes-Davis");
  });

  it("podnosi zarez bez razmaka i razmak viška (imena sudija)", () => {
    expect(formatPersonName("PUKL,SASA")).toBe("Sasa Pukl");
    expect(formatPersonName("HORDOV, TOMISLAV ")).toBe("Tomislav Hordov");
  });

  it("keeps initials in capitals, two-letter names in title case", () => {
    expect(formatPersonName("SHORTS, TJ")).toBe("TJ Shorts");
    expect(formatPersonName("LEDAY, CJ")).toBe("CJ Leday");
    expect(formatPersonName("SMITH, AJ")).toBe("AJ Smith");
    expect(formatPersonName("JONES, T.J.")).toBe("T.J. Jones");
    expect(formatPersonName("LAWSON, TY")).toBe("Ty Lawson");
    expect(formatPersonName("HORFORD, AL")).toBe("Al Horford");
  });

  it("ne kvari rimske sufikse", () => {
    expect(formatPersonName("CLARK III, JIMMY")).toBe("Jimmy Clark III");
    expect(formatPersonName("GRIFFIN II, ALAN")).toBe("Alan Griffin II");
    expect(formatPersonName("SMITH IV, JOHN")).toBe("John Smith IV");
  });

  it("piše Jr. i Sr. sa tačkom, i kad je API izostavi", () => {
    expect(formatPersonName("PAYNE JR., CAMERON")).toBe("Cameron Payne Jr.");
    expect(formatPersonName("PAYNE JR, CAMERON")).toBe("Cameron Payne Jr.");
    expect(formatPersonName("BROWN SR., DEE")).toBe("Dee Brown Sr.");
  });

  it("jednu reč prezimena nikad ne čita kao sufiks", () => {
    expect(formatPersonName("IV, IVAN")).toBe("Ivan Iv");
  });
});

describe("normalizeForSearch", () => {
  it("uklanja kvačice", () => {
    expect(normalizeForSearch("Petrušev")).toBe("petrusev");
  });

  it('"đ" se poklapa i sa "dj" i sa "d"', () => {
    const name = normalizeForSearch("Đorđević");
    expect(name).toBe(normalizeForSearch("djordjevic"));
    expect(name).toBe(normalizeForSearch("dordevic"));
  });
});

describe("splitName", () => {
  it("prva reč je ime, ostalo prezime", () => {
    expect(splitName("Sasha Vezenkov")).toEqual({ first: "Sasha", last: "Vezenkov" });
    expect(splitName("Nando De Colo")).toEqual({ first: "Nando", last: "De Colo" });
  });

  it("jedno ime ide u prezime", () => {
    expect(splitName("Neymar")).toEqual({ first: "", last: "Neymar" });
  });
});

describe("formatGameDate", () => {
  it("prikazuje beogradsko vreme", () => {
    // 18:00 UTC u novembru je 19:00 u Beogradu (UTC+1)
    expect(formatGameDate("2026-11-24T18:00:00Z")).toBe("Tue 24 Nov, 19:00");
  });

  it('writes September as "Sep", not "Sept"', () => {
    // 18:00 UTC in September is 20:00 in Belgrade (UTC+2)
    expect(formatGameDate("2026-09-29T18:00:00Z")).toBe("Tue 29 Sep, 20:00");
  });
});

describe("formatDayMonth", () => {
  it("uses a three-letter month in Belgrade time", () => {
    expect(formatDayMonth("2026-09-29T18:00:00Z")).toBe("29 Sep");
    // 23:30 UTC on 30 Sep is already 1 Oct in Belgrade
    expect(formatDayMonth("2026-09-30T23:30:00Z")).toBe("1 Oct");
  });
});

describe("dayKey", () => {
  it("is the Belgrade calendar day, not the UTC one", () => {
    expect(dayKey("2026-12-10T19:30:00Z")).toBe("2026-12-10");
    // 23:30 UTC in winter is 00:30 the next day in Belgrade (UTC+1)
    expect(dayKey("2026-12-10T23:30:00Z")).toBe("2026-12-11");
  });

  it("follows the end of summer time (last Sunday of October)", () => {
    // Sat 24 Oct 2026, still UTC+2: 22:30 UTC is 00:30 on Sunday
    expect(dayKey("2026-10-24T22:30:00Z")).toBe("2026-10-25");
    // Sun 25 Oct 2026, now UTC+1: 22:30 UTC is 23:30 the same day
    expect(dayKey("2026-10-25T22:30:00Z")).toBe("2026-10-25");
    expect(dayKey("2026-10-25T23:00:00Z")).toBe("2026-10-26");
  });

  it("follows the start of summer time (last Sunday of March)", () => {
    // Sat 27 Mar 2027, UTC+1: 22:30 UTC is 23:30 the same day
    expect(dayKey("2027-03-27T22:30:00Z")).toBe("2027-03-27");
    // Sun 28 Mar 2027, now UTC+2: 22:30 UTC is 00:30 on Monday
    expect(dayKey("2027-03-28T22:30:00Z")).toBe("2027-03-29");
    // 00:30 UTC, before the switch at 01:00 UTC: 01:30 in Belgrade
    expect(dayKey("2027-03-28T00:30:00Z")).toBe("2027-03-28");
  });

  it("takes a Date as well", () => {
    expect(dayKey(new Date("2026-12-12T23:15:00Z"))).toBe("2026-12-13");
  });
});

describe("formatDayLabel", () => {
  it('writes a day key as "Thu 10 Dec"', () => {
    expect(formatDayLabel("2026-12-10")).toBe("Thu 10 Dec");
    expect(formatDayLabel("2026-09-29")).toBe("Tue 29 Sep");
  });
});

describe("formatTime", () => {
  it("shows Belgrade time in winter and summer", () => {
    expect(formatTime("2026-12-10T19:30:00Z")).toBe("20:30");
    expect(formatTime("2027-04-15T18:00:00Z")).toBe("20:00");
  });
});

describe("ordinal", () => {
  it.each([
    [1, "1st"],
    [2, "2nd"],
    [3, "3rd"],
    [4, "4th"],
    [11, "11th"],
    [12, "12th"],
    [13, "13th"],
    [20, "20th"],
    [21, "21st"],
    [22, "22nd"],
  ])("%i -> %s", (n, text) => {
    expect(ordinal(n)).toBe(text);
  });
});
