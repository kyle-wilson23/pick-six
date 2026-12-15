import type { CountClaim } from "./line-schema";
import type { CommentaryWeekViewRow } from "./week-view";

type Digest = { year: number; week: number };

/** Years with at least one row, ignoring digest-year rows after the digest week. */
export function yearsOnViewThroughDigest(
  rows: CommentaryWeekViewRow[],
  digest: Digest,
): Set<number> {
  const years = new Set<number>();
  for (const row of rows) {
    if (row.year === digest.year && row.week > digest.week) continue;
    years.add(row.year);
  }
  return years;
}

const NUMBER_WORDS = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
  "twenty",
];

function yearPosition(sentence: string, year: number): number {
  return sentence.search(new RegExp(`(?<!\\d)${year}(?!\\d)`));
}

const NUMBER_WORD_PATTERN = NUMBER_WORDS.join("|");
const COMPOUND_UNITS = NUMBER_WORDS.slice(1, 10).join("|");

/** Years, week references, and "N-point" phrases name something other than a count. */
function withoutNonCounts(sentence: string): string {
  return sentence
    .replace(/(?<!\d)\d{4}(?!\d)/g, " ")
    .replace(/\bweeks?\s+\d+(?:\s*(?:-|\u2013|to|through)\s*\d+)*/gi, " ")
    .replace(new RegExp(`\\b(?:\\d+|${NUMBER_WORD_PATTERN})[\\s-]points?\\b`, "gi"), " ");
}

/**
 * Count tokens in order of appearance: digit runs, number words through twenty,
 * "twenty-one" to "twenty-nine", and "no"/"none" as 0 ("no" not before a period).
 */
function countTokens(sentence: string): number[] {
  const pattern = new RegExp(
    `\\b(?:twenty-(${COMPOUND_UNITS})|(none)|(no)(?!\\.)|(${NUMBER_WORD_PATTERN})|(\\d+(?:\\.\\d+)?))\\b`,
    "gi",
  );
  const tokens: number[] = [];
  for (const match of withoutNonCounts(sentence).matchAll(pattern)) {
    if (match[1] != null) tokens.push(20 + NUMBER_WORDS.indexOf(match[1].toLowerCase()));
    else if (match[2] != null || match[3] != null) tokens.push(0);
    else if (match[4] != null) tokens.push(NUMBER_WORDS.indexOf(match[4].toLowerCase()));
    else tokens.push(Number(match[5]));
  }
  return tokens;
}

/** The claimed counts, in the order their years first appear, are an ordered subsequence. */
function sentenceStatesCounts(
  sentence: string,
  years: { year: number; count: number }[],
): boolean {
  const ordered = [...years].sort(
    (left, right) => yearPosition(sentence, left.year) - yearPosition(sentence, right.year),
  );
  const tokens = countTokens(sentence);
  let at = 0;
  for (const { count } of ordered) {
    const found = tokens.indexOf(count, at);
    if (found === -1) return false;
    at = found + 1;
  }
  return true;
}

function rowMatchesFilter(claim: CountClaim, row: CommentaryWeekViewRow): boolean {
  if (claim.personId != null && row.personId !== claim.personId) return false;
  if (claim.outcome != null && row.outcome !== claim.outcome) return false;
  if (claim.points != null && row.points !== claim.points) return false;
  if (claim.team != null && row.teamAbbreviation !== claim.team) return false;
  if (claim.weekFrom != null && row.week < claim.weekFrom) return false;
  if (claim.weekTo != null && row.week > claim.weekTo) return false;
  return true;
}

/**
 * True only when the claim recounts over the loaded rows and the sentence carries it.
 * Pure. One filter applies to every named year. A digest-year claim needs `weekTo` set
 * and no later than the digest week, and counts that year only through the digest week.
 */
export function confirmCountClaim(
  claim: CountClaim,
  sentence: string,
  rows: CommentaryWeekViewRow[],
  digest: Digest,
): boolean {
  if (claim.years.length === 0) return false;
  const claimedYears = claim.years.map((entry) => entry.year);
  if (new Set(claimedYears).size !== claimedYears.length) return false;

  if (claim.personId != null && !rows.some((row) => row.personId === claim.personId)) return false;
  if (claim.team != null && !rows.some((row) => row.teamAbbreviation === claim.team)) return false;
  if (claim.weekFrom != null && claim.weekFrom < 1) return false;
  if (claim.weekTo != null && claim.weekTo < 1) return false;
  if (claim.weekFrom != null && claim.weekTo != null && claim.weekFrom > claim.weekTo) return false;

  const yearsOnView = yearsOnViewThroughDigest(rows, digest);
  for (const { year, count } of claim.years) {
    if (!Number.isInteger(count) || count < 0) return false;
    if (!yearsOnView.has(year)) return false;
    if (year === digest.year && (claim.weekTo == null || claim.weekTo > digest.week)) return false;
    if (yearPosition(sentence, year) === -1) return false;

    let recount = 0;
    for (const row of rows) {
      if (row.year !== year) continue;
      if (year === digest.year && row.week > digest.week) continue;
      if (rowMatchesFilter(claim, row)) recount += 1;
    }
    if (recount !== count) return false;
  }
  return sentenceStatesCounts(sentence, claim.years);
}
