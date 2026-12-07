import localFont from "next/font/local";

/*
 * Barlow (text) and Barlow Condensed (headings, names, numbers), self-hosted from
 * app/fonts (SIL OFL, see app/fonts/OFL.txt). Only the weights the UI uses.
 *
 * Each family is split into two subsets, like Google Fonts does: latin (always
 * needed, preloaded) and latin-ext (š, č, ć, đ, ž, ğ...: downloaded only when a
 * page actually contains such a letter, thanks to `unicode-range`).
 *
 * In CSS the stack is `latin, latin-ext, fallback`. next/font appends a tuned
 * Arial fallback to each variable, so the latin calls turn it off
 * (`adjustFontFallback: false`, `fallback: []`): otherwise that Arial would sit
 * between the two subsets and catch every š before latin-ext is ever tried.
 */

// Options must be literals: next/font reads them at build time, it does not run this file.
// The unicode-range values are the ones @fontsource and Google Fonts use.

export const barlowLatin = localFont({
  src: [
    { path: "./fonts/barlow-latin-400-normal.woff2", weight: "400" },
    { path: "./fonts/barlow-latin-500-normal.woff2", weight: "500" },
    { path: "./fonts/barlow-latin-600-normal.woff2", weight: "600" },
    { path: "./fonts/barlow-latin-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-barlow-latin",
  display: "swap",
  adjustFontFallback: false,
  fallback: [],
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD",
    },
  ],
});

export const barlowExt = localFont({
  src: [
    { path: "./fonts/barlow-latin-ext-400-normal.woff2", weight: "400" },
    { path: "./fonts/barlow-latin-ext-500-normal.woff2", weight: "500" },
    { path: "./fonts/barlow-latin-ext-600-normal.woff2", weight: "600" },
    { path: "./fonts/barlow-latin-ext-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-barlow-ext",
  display: "swap",
  preload: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF",
    },
  ],
});

export const condensedLatin = localFont({
  src: [
    { path: "./fonts/barlow-condensed-latin-500-normal.woff2", weight: "500" },
    { path: "./fonts/barlow-condensed-latin-600-normal.woff2", weight: "600" },
    { path: "./fonts/barlow-condensed-latin-700-normal.woff2", weight: "700" },
    { path: "./fonts/barlow-condensed-latin-800-normal.woff2", weight: "800" },
  ],
  variable: "--font-condensed-latin",
  display: "swap",
  adjustFontFallback: false,
  fallback: [],
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD",
    },
  ],
});

export const condensedExt = localFont({
  src: [
    { path: "./fonts/barlow-condensed-latin-ext-500-normal.woff2", weight: "500" },
    { path: "./fonts/barlow-condensed-latin-ext-600-normal.woff2", weight: "600" },
    { path: "./fonts/barlow-condensed-latin-ext-700-normal.woff2", weight: "700" },
    { path: "./fonts/barlow-condensed-latin-ext-800-normal.woff2", weight: "800" },
  ],
  variable: "--font-condensed-ext",
  display: "swap",
  preload: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF",
    },
  ],
});

/** Class names that declare all four variables; put them on <html>. */
export const fontVariables = [barlowLatin, barlowExt, condensedLatin, condensedExt]
  .map((font) => font.variable)
  .join(" ");
