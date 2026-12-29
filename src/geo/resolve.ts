import type { Job } from "@/scrapers/types";
import { countries } from "./countries";
import type { JobCountries } from "./match";
import { AMBIGUOUS, CA_PROVINCES, CITIES, COUNTRY_ALIASES, GLOBAL_WORDS, NOISE, REGIONS, REMOTE_WORDS, US_STATES } from "./places";

type Place =
  | { kind: "country" | "state"; code: string }
  /** `codes`: every country with a city of this name, most likely first. */
  | { kind: "city"; codes: string[] }
  | { kind: "region"; codes: string[] }
  | { kind: "global" | "remote" | "noise" };

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ø/gi, "o").replace(/ł/gi, "l").replace(/ı/g, "i").toLowerCase();
const words = (s: string) => plain(s).replace(/&/g, " and ").replace(/['’.]/g, "").split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const list = (s: string) => s.split(",").map((x) => x.trim().replace(/\s+/g, " "));

const NAMES = new Map<string, Place>();
const add = (names: string, place: Place) => list(names).forEach((n) => NAMES.set(n, place));
add(NOISE, { kind: "noise" });
add(REMOTE_WORDS, { kind: "remote" });
add(GLOBAL_WORDS, { kind: "global" });
for (const [code, names] of Object.entries(CITIES)) add(names, { kind: "city", codes: [code] });
for (const [name, codes] of Object.entries(AMBIGUOUS)) add(name, { kind: "city", codes: codes.split(" ") });
for (const name of Object.values(US_STATES)) add(name, { kind: "state", code: "US" });
for (const name of Object.values(CA_PROVINCES)) add(name, { kind: "state", code: "CA" });
for (const [names, codes] of Object.entries(REGIONS)) add(names, { kind: "region", codes: [...new Set(codes.split(" "))] });
for (const { code, name } of countries) NAMES.set(words(name).join(" "), { kind: "country", code });
for (const [code, names] of Object.entries(COUNTRY_ALIASES)) add(names, { kind: "country", code });

const LONGEST = Math.max(...[...NAMES.keys()].map((n) => n.split(" ").length));
const CODES = new Set(countries.map((c) => c.code));

interface Token {
  /** Lowercase word, or "," for a comma, or "|" between separate places. */
  text: string;
  /** Written in capitals, like "CA". */
  upper: boolean;
}

function tokenize(text: string): Token[] {
  // "St. Louis" and "U.S." lose their dots; hyphens and brackets only separate words.
  const parts = text.replace(/\bU\.\s?S\.(\s?A\.)?/g, "US").replace(/['’.]/g, "").match(/[\p{L}\p{M}\p{N}]+|[,;|/&+•·\n]/gu) ?? [];
  return parts.map((p) => {
    if (p === ",") return { text: ",", upper: false };
    if (/^[^\p{L}\p{N}]/u.test(p)) return { text: p === "&" ? "and" : "|", upper: false };
    return { text: plain(p), upper: /^[A-Z]{2}$/.test(p) };
  });
}

/** What a two-letter code in capitals means, judging by the place next to it. */
function readCode(code: string, prev: Place | undefined, next: Place | undefined, hint: string[]): Place | null {
  if (hint.includes(code)) return { kind: "country", code };
  const near = prev?.kind === "city" ? prev : next?.kind === "city" && !prev ? next : null;
  // "Berlin, DE" is Germany, but "Wilmington, DE" is Delaware.
  if (near && near.codes[0] === code && code !== "US") return { kind: "country", code };
  if (US_STATES[code]) return { kind: "state", code: "US" };
  if (CA_PROVINCES[code] && (prev || code !== "NL")) return { kind: "state", code: "CA" };
  return CODES.has(code) ? { kind: "country", code } : null;
}

interface Reading {
  codes: Set<string>;
  global: boolean;
  remote: boolean;
  /** Some words weren't recognised. */
  unknown: boolean;
}

/** Longest known name starting at token i. */
function nameAt(tokens: Token[], i: number): { place: Place; length: number } | null {
  let name = "";
  let best: { place: Place; length: number } | null = null;
  for (let n = 0; n < LONGEST && i + n < tokens.length; n++) {
    const t = tokens[i + n].text;
    if (t === "," || t === "|") break;
    name += n ? ` ${t}` : t;
    const place = NAMES.get(name);
    if (place) best = { place, length: n + 1 };
  }
  return best;
}

/**
 * Read one location text. Places divided by ; | / or "or" are read separately.
 * `hint`: country from the board's own field, to tell places with the same name apart.
 */
export function readLocation(text: string, hint: string[] = []): Reading {
  const out: Reading = { codes: new Set(), global: false, remote: false, unknown: false };
  const tokens = tokenize(text);
  let segment: Place[] = [];
  let hasState = false;

  const flush = () => {
    readSegment(segment, hint).forEach((c) => out.codes.add(c));
    hasState ||= segment.some((p) => p.kind === "state" && p.code === "US");
    segment = [];
  };

  for (let i = 0; i < tokens.length; ) {
    const t = tokens[i];
    const next = tokens[i + 1];
    if (t.text === ",") {
      i++;
      continue;
    }
    // "Portland, OR" is Oregon; "London OR Dublin" are two places.
    const isOr = t.text === "or" && !(t.upper && i > 0 && (!next || next.text === "," || next.text === "|" || nameAt(tokens, i + 1)?.place === NAMES.get("usa")));
    if (t.text === "|" || t.text === "and" || isOr) {
      flush();
      i++;
      continue;
    }

    const prev = segment.at(-1);
    const found = nameAt(tokens, i);
    // "Indianapolis, IN" is a state, "Remote in US" is just a word.
    const isWord = found?.place.kind === "noise" && !(t.upper && tokens[i - 1]?.text === ",");
    if (found && (found.place.kind !== "noise" || isWord)) {
      if (found.place.kind === "global") out.global = true;
      else if (found.place.kind === "remote") out.remote = true;
      else if (found.place.kind !== "noise") segment.push(found.place);
      i += found.length;
      continue;
    }
    if (t.upper) {
      const after = nameAt(tokens, next?.text === "," ? i + 2 : i + 1)?.place;
      const place = readCode(t.text.toUpperCase(), prev, after, hint);
      if (place) {
        segment.push(place);
        i++;
        continue;
      }
    }
    if (!found && !/^\d+$/.test(t.text)) out.unknown = true;
    i++;
  }
  flush();
  // "Florida; Georgia; Texas" is a list of states.
  if (hasState && out.codes.delete("GE")) out.codes.add("US");
  return out;
}

/** Countries of places that belong together, like "Vienna, VA, US" or "SF, NYC, London, UK". */
function readSegment(found: Place[], hint: string[]): Set<string> {
  // Georgia is the US state next to a US city or "US", otherwise the country.
  const inUs = (p?: Place) => (p?.kind === "city" ? p.codes.includes("US") : p?.kind === "country" && p.code === "US");
  const places = found.map((p, i): Place => (p.kind === "country" && p.code === "GE" && (hint.includes("US") || inUs(found[i - 1]) || inUs(found[i + 1])) ? { kind: "state", code: "US" } : p));
  const codes = new Set<string>();
  const regions: string[][] = [];
  places.forEach((p, i) => {
    const prev = places[i - 1];
    const next = places[i + 1];
    if (p.kind === "country" || p.kind === "state") codes.add(p.code);
    else if (p.kind === "city") {
      if (next?.kind === "state" || next?.kind === "country") codes.add(next.code);
      else if (prev?.kind === "country" && p.codes.includes(prev.code)) codes.add(prev.code);
      else codes.add(p.codes.find((c) => hint.includes(c)) ?? p.codes[0]);
    } else if (p.kind === "region") regions.push(p.codes);
  });
  // "EMEA - London" is one place; "Europe" alone is all of it.
  for (const r of regions) if (!r.some((c) => codes.has(c))) r.forEach((c) => codes.add(c));
  return codes;
}

/** Country from a job board's own field: a code or a name. */
function readCountry(value: string): string[] {
  const code = value.trim().toUpperCase();
  return CODES.has(code) ? [code] : [...readLocation(value).codes];
}

/**
 * Countries a job is open to. The text is read first; the board's country field only fills in
 * for texts we can't place (it is sometimes wrong). "Remote" without any country means everywhere.
 */
export function jobCountries(job: Pick<Job, "locations" | "remote">): JobCountries {
  const codes = new Set<string>();
  let remote = !!job.remote;
  let unknown = false;
  for (const { text, country } of job.locations ?? []) {
    const own = country ? readCountry(country) : [];
    const r = readLocation(text ?? "", own);
    if (r.global && !r.codes.size) return "all";
    remote ||= r.remote;
    const found = r.codes.size ? [...r.codes] : own;
    found.forEach((c) => codes.add(c));
    if (!found.length && r.unknown) unknown = true;
  }
  if (codes.size) return [...codes];
  return remote && !unknown ? "all" : null;
}
