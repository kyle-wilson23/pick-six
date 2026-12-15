import type { CommentaryLine, CountClaim } from "./line-schema";

/** "YEAR week N" and "YEAR, week N". */
const YEAR_THEN_WEEK = /\b(\d{4}),?\s+week\s+(\d+)\b/gi;

/**
 * "week N of YEAR" and "week N in YEAR". A year that is itself followed by "week M" starts
 * a "YEAR week M" pair, so "week 10 of 2022, 2024 week 3" does not read as week 10 of 2024.
 * "week N, YEAR" is not read: "Through week 4, 2026 has six" is a span, not one cell.
 */
const WEEK_THEN_YEAR = /\bweek\s+(\d+)\s+(?:of|in)\s+(\d{4})\b(?!,?\s+week\s+\d)/gi;

function pairKey(year: number, week: number): string {
  return `${year}\u0000${week}`;
}

/** Every (year, week) pair the sentence names in one of the three written forms. */
function sentencePairs(sentence: string): Set<string> {
  const pairs = new Set<string>();
  for (const match of sentence.matchAll(YEAR_THEN_WEEK)) {
    pairs.add(pairKey(Number(match[1]), Number(match[2])));
  }
  for (const match of sentence.matchAll(WEEK_THEN_YEAR)) {
    pairs.add(pairKey(Number(match[2]), Number(match[1])));
  }
  return pairs;
}

/**
 * The (year, week) pairs a line cites: its sentence's own pairs, plus its cell unless the
 * line carries a count claim (a count line's cell is only an anchor).
 */
function citedPairs(line: CommentaryLine): Set<string> {
  const pairs = sentencePairs(line.sentence);
  if (line.count == null) pairs.add(pairKey(line.year, line.week));
  return pairs;
}

function normalizedSentence(sentence: string): string {
  return sentence.toLowerCase().replace(/\s+/g, " ").trim();
}

function sharesPair(left: Set<string>, right: Set<string>): boolean {
  for (const pair of left) {
    if (right.has(pair)) return true;
  }
  return false;
}

function sameFilter(left: CountClaim, right: CountClaim): boolean {
  return (
    left.personId === right.personId &&
    left.outcome === right.outcome &&
    left.points === right.points &&
    left.team === right.team &&
    left.weekFrom === right.weekFrom &&
    left.weekTo === right.weekTo
  );
}

function sameYears(left: CountClaim, right: CountClaim): boolean {
  const leftYears = new Set(left.years.map((entry) => entry.year));
  const rightYears = new Set(right.years.map((entry) => entry.year));
  if (leftYears.size === 0 || leftYears.size !== rightYears.size) return false;
  for (const year of leftYears) {
    if (!rightYears.has(year)) return false;
  }
  return true;
}

/**
 * True when two lines state the same fact, judged by the cells and the (year, week) pairs
 * they cite rather than by wording. Pure and symmetric.
 *
 * - A sentence that matches the other once case and whitespace are normalized is a repeat.
 * - Two count lines repeat when they carry the same filter and the same set of years.
 * - Otherwise lines repeat when they share a cited (year, week) pair and either name the
 *   same person or share a named team, points, and outcome. A count line's cell is only an
 *   anchor, so its pairs come from its sentence alone, and a count line still repeats a
 *   lone or count line whose sentence cites the same pair for the same person.
 */
export function repeatsFact(left: CommentaryLine, right: CommentaryLine): boolean {
  if (normalizedSentence(left.sentence) === normalizedSentence(right.sentence)) return true;
  if (
    left.count != null &&
    right.count != null &&
    sameFilter(left.count, right.count) &&
    sameYears(left.count, right.count)
  ) {
    return true;
  }
  if (!sharesPair(citedPairs(left), citedPairs(right))) return false;
  if (left.personId === right.personId) return true;
  return (
    left.team != null &&
    left.team === right.team &&
    left.points === right.points &&
    left.outcome === right.outcome
  );
}
