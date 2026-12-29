/** Which jobs to show, by the fewest years of experience they ask for. */
export type ExperienceFilter = "any" | "0-2" | "3-5" | "6-9" | "10+";

export const EXPERIENCE_OPTIONS: { value: ExperienceFilter; label: string; min: number; max: number }[] = [
  { value: "any", label: "Any", min: 0, max: Infinity },
  { value: "0-2", label: "0–2 years", min: 0, max: 2 },
  { value: "3-5", label: "3–5 years", min: 3, max: 5 },
  { value: "6-9", label: "6–9 years", min: 6, max: 9 },
  { value: "10+", label: "10+ years", min: 10, max: Infinity },
];

/** Jobs that don't say how many years only match "any". */
export function matchesExperience(minYears: number | null | undefined, filter: ExperienceFilter): boolean {
  if (filter === "any") return true;
  const o = EXPERIENCE_OPTIONS.find((x) => x.value === filter)!;
  return minYears != null && minYears >= o.min && minYears <= o.max;
}

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen"];
const NUM = `(?:\\d{1,2}(?:[.,]5)?|${WORDS.slice(1).join("|")})`;
/** "5+ years", "3-5 yrs", "3 to 5 years", "five (5) years", "5 ans", "5 Jahre", "5 anos". */
const YEARS = new RegExp(
  `(?<![\\d.,$€£])\\b(${NUM})(?:\\s*\\(\\d{1,2}\\))?\\s*(\\+|plus\\b|or more\\b)?(?:\\s*(?:-|–|—|to|or|à|a|bis|e)\\s*(${NUM})\\s*(\\+)?)?(?:\\s*\\(\\d{1,2}\\))?[\\s-]*(\\+|or more)?\\s*(?:full\\s+)?(?:years?|yrs?|yoe|ans|années|jahren?|años|anos|anni)\\b['’]?`,
  "gi",
);
const EXPERIENCE = /experien|expérien|erfahrung|esperien|experiên|\byoe\b|track record|background/i;
/** What follows "5+ years" when it's about the job, even without the word "experience". */
const DOING = /^\s*(?:\+\s*)?(?:of|in|as|at|with|working|building|leading|managing|professional|relevant|hands|post|designing|developing|shipping|running|selling|practicing|(?!vesting|running)[a-z]{3,}ing)\b/i;
const AT_LEAST = /(?:minimum|min\.?|at least|least|mindestens|au moins|mínimo|al menos|over|more than)(?:\s+of)?[\s:]*$/i;
/** The company's age, benefits, contract length... not a requirement. */
const NOT_REQUIRED_BEFORE = /(?:\b(?:last|past|next|previous|first|every|after|within|combined|collective\w*|founded|for|our|we have|we've|team (?:has|have|with|brings)|bring together|age of|aged?)(?:\s+(?:over|the|than|nearly|almost|about|more than))*\s*)$/i;
const NOT_REQUIRED_AFTER = /^\s*(?:ago|old|of age|in a row|running|vesting|contract|warranty|cliff|fixed|of (?:combined(?!,)|collective|service|tenure|employment(?! law)|vesting|history)|(?:in business|of (?:innovation|growth))\s*(?:[.,]|$))/i;
const AT_MOST = /(?:up to|no more than|less than|under|maximum(?: of)?|bis zu|até|hasta|jusqu['’]à)\s*$/i;
const NICE_TO_HAVE = /\b(?:preferred|a plus|is a plus|bonus|nice to have|nice-to-have|ideally|desirable|advantage\w*)\b/i;
const NEW_TO_WORK = /\b(?:intern|interns|internship|praktik\w*|stagiaire|stage|estágio|estagi[áa]ri[oa]|working student|werkstudent\w*|apprentice\w*|alternan\w*|new grad\w*|graduate|campus|early career|entry[- ]level|trainee)\b/i;

const toNumber = (s: string) => {
  const word = WORDS.indexOf(s.toLowerCase());
  return word >= 0 ? word : Math.floor(Number(s.replace(",", ".")));
};

/** Job description HTML (also double-escaped, like Greenhouse) to text with one line per paragraph or list item. */
export function htmlToText(html: string): string {
  const unescape = (s: string) =>
    s
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&rsquo;/g, "'")
      .replace(/&nbsp;|&#160;/g, " ")
      .replace(/&[mn]dash;/g, "-")
      .replace(/&amp;/g, "&");
  return unescape(unescape(html).replace(/<\/?(?:p|li|ul|ol|div|br|h\d|tr)\b[^>]*>/gi, "\n").replace(/<[^>]*>/g, ""));
}

/**
 * Fewest years of experience the job asks for, or null when it doesn't say.
 * With several requirements ("8+ years in software, 3+ years of Go") the highest one counts,
 * because an applicant needs all of them. Nice-to-haves only count when there is nothing else.
 */
export function requiredYears(title: string, description = ""): number | null {
  let required = -1;
  let optional = -1;
  for (const m of description.replace(/\u00a0/g, " ").matchAll(YEARS)) {
    const text = m.input;
    const at = m.index;
    const lineStart = text.lastIndexOf("\n", at) + 1;
    const lineEnd = text.indexOf("\n", at) < 0 ? text.length : text.indexOf("\n", at);
    const before = text.slice(Math.max(lineStart, at - 60), at).replace(/^.*[.!?]\s/, "");
    const after = text.slice(at + m[0].length, Math.min(lineEnd, at + m[0].length + 90)).split(/[.!?;]\s/)[0];
    if (NOT_REQUIRED_BEFORE.test(before) || NOT_REQUIRED_AFTER.test(after)) continue;
    const exact = !(m[2] || m[3] || m[4] || m[5] || AT_LEAST.test(before));
    if (!EXPERIENCE.test(after) && !EXPERIENCE.test(before) && (exact || !DOING.test(after))) continue;
    const years = AT_MOST.test(before) ? 0 : toNumber(m[1]);
    if (years > 20) continue;
    if (NICE_TO_HAVE.test(before + after)) optional = Math.max(optional, years);
    else required = Math.max(required, years);
  }
  if (required >= 0) return required;
  if (NEW_TO_WORK.test(title)) return 0;
  return optional >= 0 ? optional : null;
}
