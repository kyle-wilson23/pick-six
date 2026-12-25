import { confirmCountClaim, yearsOnViewThroughDigest } from "./count-claim";
import type { CommentaryLine } from "./line-schema";
import { QUIET_WEEK_SENTENCE } from "./quiet-week";
import { repeatsFact } from "./repeat-fact";
import type { CommentaryWeekViewRow } from "./week-view";

const MAX_CONFIRMED = 3;

const BANNED_PHRASE = /league history|all-time/i;

/** One result in one week, including an optional comma after the year and the week. */
const SINGLE_RESULT_TEMPLATE =
  /\b(?:won|lost|tied) in \d{4},?\s+week \d+,?\s+(?:(?:playing|played|plays) for \S+\s+(?:with|for)|on \S+\s+for|(?:with|using|by selecting|picked) \S+\s+(?:with|for))\s+\d+\s+points?\b/i;

/** Members pick teams. A kept sentence names the team with "with". */
export function rewriteTeamPlayPhrase(sentence: string): string {
  return sentence.replace(/\b(?:playing|played|plays) for\b/gi, (_match, offset: number) => {
    return sentence.slice(0, offset).trim() === "" ? "With" : "with";
  });
}

const WIDER_THAN_ONE_RESULT = /\bin a row\b|\bstraight\b|\bhighest\b|\blowest\b|\bonly\b/i;

const YEAR_COMPARISON =
  /\b(last|next|previous|prior) year\b|\byears? ago\b|\ba year (earlier|later|before|after)\b/i;

function namesFourDigitYear(sentence: string): boolean {
  return /\b\d{4}\b/.test(sentence);
}

function citedYears(sentence: string): number[] {
  return [...sentence.matchAll(/\b(\d{4})\b/g)].map((match) => Number(match[1]));
}

/** One person, one week, one year: "scored N points on TEAM in week W of YEAR". */
const SCORED_SINGLE_RESULT =
  /\bscored\s+\d+\s+points?\s+(?:on|with|using|by selecting|picked)\s+\S+\s+in\s+week\s+\d+\s+of\s+\d{4}\b/i;

/** One person, one week, one year: "scored a 2-point win", "2 point win", "2-point win", "two-point win". */
const TWO_POINT_WIN =
  /\b(?:scored\s+a\s+)?(?:2[\s-]point|two-point)\s+win\b/i;

/**
 * Year and week first, then one named person and one team, and nothing more:
 * "In 2022 week 10, Jack scored 2 points on WAS." The name is one capitalized run of
 * 1-4 tokens, so a comma or "and" name list cannot match. No `i` flag: names stay capitalized.
 */
const DATED_SINGLE_RESULT =
  /^(?:In\s+)?\d{4},?\s+week\s+\d+,?\s+[A-Z][\w'’.-]*(?:\s+[A-Z][\w'’.-]*){0,3}\s+scored\s+\d+\s+points?\s+(?:on|with|using|by selecting|picked)\s+[A-Za-z]+\.?$/;

function loneSingleResultTemplate(sentence: string): boolean {
  if (WIDER_THAN_ONE_RESULT.test(sentence)) return false;
  if (SINGLE_RESULT_TEMPLATE.test(sentence)) return true;
  if (new Set(citedYears(sentence)).size >= 2) return false;
  if (/\b(?:players|people)\b/i.test(sentence)) return false;
  if (DATED_SINGLE_RESULT.test(sentence.trim())) return true;
  if (
    TWO_POINT_WIN.test(sentence) &&
    !severalPeopleOrCrowd(sentence) &&
    namesOneWeekAndOneYear(sentence)
  ) {
    return true;
  }
  return SCORED_SINGLE_RESULT.test(sentence);
}

function severalPeopleOrCrowd(sentence: string): boolean {
  if (/\b(?:players|people|player)\b/i.test(sentence)) return true;
  if (/\b[A-Z][a-z]+,/.test(sentence)) return true;
  return /\b[A-Z][\w'’.-]*\s+and\s+[A-Z]/.test(sentence);
}

function citedWeeks(sentence: string): number[] {
  return [...sentence.matchAll(/\bweek\s+(\d+)\b/gi)].map((match) => Number(match[1]));
}

function namesOneWeekAndOneYear(sentence: string): boolean {
  return new Set(citedWeeks(sentence)).size === 1 && new Set(citedYears(sentence)).size === 1;
}

function digestYearRowsThroughWeek(
  rows: CommentaryWeekViewRow[],
  digest: { year: number; week: number },
): boolean {
  return rows.some((row) => row.year === digest.year && row.week <= digest.week);
}

function earlierYearOnView(yearsOnView: ReadonlySet<number>, digestYear: number): boolean {
  for (const year of yearsOnView) {
    if (year < digestYear) return true;
  }
  return false;
}

function earlierYearHasDigestWeek(
  rows: CommentaryWeekViewRow[],
  digest: { year: number; week: number },
): boolean {
  return rows.some((row) => row.year < digest.year && row.week === digest.week);
}

function namesDigestWeekAsSpanEnd(sentence: string, digestWeek: number): boolean {
  const week = String(digestWeek);
  return (
    new RegExp(`\\bthrough week ${week}\\b`, "i").test(sentence) ||
    new RegExp(`\\bweeks 1 through ${week}\\b`, "i").test(sentence) ||
    new RegExp(`\\bweek 1 to ${week}\\b`, "i").test(sentence)
  );
}

/** A span of more than one year that ends in the digest year through the digest week. */
function isYearToDateLine(
  sentence: string,
  yearsOnView: ReadonlySet<number>,
  digest: { year: number; week: number },
): boolean {
  const years = citedYears(sentence);
  if (!years.includes(digest.year)) return false;
  if (!namesEarlierYear(years, yearsOnView, digest.year)) return false;
  return namesDigestWeekAsSpanEnd(sentence, digest.week);
}

/** Names the digest week and an earlier year, and is not the year-to-date span. */
function isSameWeekEarlierYearFact(
  sentence: string,
  yearsOnView: ReadonlySet<number>,
  digest: { year: number; week: number },
): boolean {
  if (isYearToDateLine(sentence, yearsOnView, digest)) return false;
  if (!namesEarlierYear(citedYears(sentence), yearsOnView, digest.year)) return false;
  return new RegExp(`\\bweek\\s+${digest.week}\\b`, "i").test(sentence);
}

function yearToDateGateOpen(
  rows: CommentaryWeekViewRow[],
  yearsOnView: ReadonlySet<number>,
  digest: { year: number; week: number },
): boolean {
  return digestYearRowsThroughWeek(rows, digest) && earlierYearOnView(yearsOnView, digest.year);
}

function rankingBlocksLine(
  sentence: string,
  keptSentences: readonly string[],
  rows: CommentaryWeekViewRow[],
  yearsOnView: ReadonlySet<number>,
  digest: { year: number; week: number },
): boolean {
  if (!yearToDateGateOpen(rows, yearsOnView, digest)) return false;
  const yearToDateKept = keptSentences.some((kept) =>
    isYearToDateLine(kept, yearsOnView, digest),
  );
  if (!yearToDateKept) return !isYearToDateLine(sentence, yearsOnView, digest);
  if (!earlierYearHasDigestWeek(rows, digest)) return false;
  const sameWeekKept = keptSentences.some((kept) =>
    isSameWeekEarlierYearFact(kept, yearsOnView, digest),
  );
  if (sameWeekKept) return false;
  if (isYearToDateLine(sentence, yearsOnView, digest)) return false;
  return !isSameWeekEarlierYearFact(sentence, yearsOnView, digest);
}

function mentionsOrdinaryPoint(sentence: string): boolean {
  return /\b(?:1|one)[\s-]?points?\b/i.test(sentence);
}

/** Someone scored, earned, won, went, picked, or had 1 point, in the same clause. */
const SCORED_ONE_POINT =
  /\b(?:scored|scores|scoring|earned|earns|earning|got|gets|took|takes|posted|collected|recorded|banked|notched|finished|won|wins|winning|picked|picks|picking|had|has|having|went|goes|going)\b[^.!?]*?(?:\b(?:1|one)[\s-]?points?\b)/i;

function crowdOfPeople(sentence: string): boolean {
  if (/\b(?:players|people|player)\b/i.test(sentence)) return true;
  if (/\bvarious teams\b/i.test(sentence)) return true;
  const nameList = sentence.match(/\b[A-Z][a-z]+,/g);
  return (nameList?.length ?? 0) >= 2;
}

/** A higher result, a miss week, or a lead, margin, or gap is a different fact. */
const OTHER_RESULT_OR_MARGIN =
  /\b(?:[2-9]|two|three)[\s-]?points?\b|\b(?:0|zero|no)[\s-]?points?\b|\b(?:lost|miss|missed|misses|missing)\b|\b(?:lead|leads|led|margin|gap|ahead|behind|trail|trails|trailed|fewer|more than)\b|\bby (?:1|one) points?\b/i;

/** A streak, a span of weeks, or a season high or low is a different fact. */
const SPAN_OR_EXTREME = /\b(?:streak|weeks|highs?|lows?)\b/i;

function namesTwoWeeks(sentence: string): boolean {
  const weeks = [...sentence.matchAll(/\bweek\s+(\d+)\b/gi)].map((match) => match[1]);
  return new Set(weeks).size >= 2;
}

/**
 * Someone scoring 1 point in one week, whether one person, two, or a crowd, is the ordinary
 * correct pick. A listed scoring verb is not required. A streak, a high or low, a higher
 * result, a miss, a margin, or a span of years or weeks is a different fact.
 */
function ordinaryOnePointWeek(sentence: string): boolean {
  if (!mentionsOrdinaryPoint(sentence)) return false;
  const ordinaryNews =
    SCORED_ONE_POINT.test(sentence) ||
    crowdOfPeople(sentence) ||
    mentionsOrdinaryPoint(sentence);
  if (!ordinaryNews) return false;
  if (WIDER_THAN_ONE_RESULT.test(sentence)) return false;
  if (SPAN_OR_EXTREME.test(sentence)) return false;
  if (OTHER_RESULT_OR_MARGIN.test(sentence)) return false;
  if (namesTwoWeeks(sentence)) return false;
  if (new Set(citedYears(sentence)).size >= 2) return false;
  return true;
}

function namesEarlierYear(years: number[], yearsOnView: ReadonlySet<number>, digestYear: number): boolean {
  return years.some((year) => year < digestYear && yearsOnView.has(year));
}

function sentenceDropped(
  sentence: string,
  yearsOnView: ReadonlySet<number>,
  digestYear: number,
): boolean {
  if (sentence.trim() === "") return true;
  if (sentence === QUIET_WEEK_SENTENCE) return true;
  if (BANNED_PHRASE.test(sentence)) return true;
  if (loneSingleResultTemplate(sentence)) return true;
  if (ordinaryOnePointWeek(sentence)) return true;
  const years = citedYears(sentence);
  if (years.includes(digestYear) && !namesEarlierYear(years, yearsOnView, digestYear)) return true;
  if (!namesFourDigitYear(sentence) && YEAR_COMPARISON.test(sentence)) return true;
  return years.some((year) => !yearsOnView.has(year));
}

function citedTeam(team: string | null | undefined): string | null {
  return team == null ? null : team;
}

function cellsMatch(line: CommentaryLine, row: CommentaryWeekViewRow): boolean {
  if (line.outcome !== row.outcome) return false;
  if (line.points !== row.points) return false;
  if (citedTeam(line.team) !== row.teamAbbreviation) return false;
  return true;
}

function cellKey(personId: string, year: number, week: number): string {
  return `${personId}\u0000${year}\u0000${week}`;
}

/**
 * Keep a sentence only when person, year, and week hit one row and the cells match.
 * A current-season week after the digest week is not cited.
 * A sentence that names the digest year is kept only when it also names an earlier year
 * on the view through that week. A one-week restatement is judged on the original
 * wording. A kept sentence then replaces playing for, played for, and plays for
 * with "with". A line with a count claim is also dropped unless the app's recount over
 * `rows` equals every claimed count. Does not pad the list.
 */
export function confirmCommentaryLines(
  lines: CommentaryLine[],
  rows: CommentaryWeekViewRow[],
  digest: { year: number; week: number },
): string[] {
  return confirmCommentaryLineRecords(lines, rows, digest).map(
    (record) => record.sentence,
  );
}

export type ConfirmedCommentaryLine = {
  sentence: string;
  line: CommentaryLine;
};

/**
 * Same checks as `confirmCommentaryLines`, returning each kept sentence with the line it
 * came from. A line that restates a fact of a line in `alreadyKept` or of an earlier kept
 * line in this batch is dropped (see `repeatsFact`); the earlier line wins. The cap counts
 * `alreadyKept`, and a dropped line does not count toward it.
 */
export function confirmCommentaryLineRecords(
  lines: CommentaryLine[],
  rows: CommentaryWeekViewRow[],
  digest: { year: number; week: number },
  alreadyKept: readonly CommentaryLine[] = [],
): ConfirmedCommentaryLine[] {
  const byCell = new Map<string, CommentaryWeekViewRow>();
  for (const row of rows) {
    const key = cellKey(row.personId, row.year, row.week);
    if (!byCell.has(key)) byCell.set(key, row);
  }
  const yearsOnView = yearsOnViewThroughDigest(rows, digest);
  const confirmed: ConfirmedCommentaryLine[] = [];
  const keptLines: CommentaryLine[] = [...alreadyKept];
  for (const line of lines) {
    if (keptLines.length >= MAX_CONFIRMED) break;
    if (line.year === digest.year) {
      if (line.week > digest.week) continue;
      const years = citedYears(line.sentence);
      if (!years.includes(digest.year) || !namesEarlierYear(years, yearsOnView, digest.year)) {
        continue;
      }
    }
    const row = byCell.get(cellKey(line.personId, line.year, line.week));
    if (row == null || !cellsMatch(line, row)) continue;
    if (sentenceDropped(line.sentence, yearsOnView, digest.year)) continue;
    if (line.count != null && !confirmCountClaim(line.count, line.sentence, rows, digest)) {
      continue;
    }
    const rewritten = rewriteTeamPlayPhrase(line.sentence);
    if (rewritten !== line.sentence && sentenceDropped(rewritten, yearsOnView, digest.year)) {
      continue;
    }
    if (keptLines.some((kept) => repeatsFact(kept, line))) continue;
    const keptSentences = [
      ...alreadyKept.map((kept) => kept.sentence),
      ...confirmed.map((record) => record.sentence),
    ];
    if (rankingBlocksLine(rewritten, keptSentences, rows, yearsOnView, digest)) continue;
    confirmed.push({ sentence: rewritten, line });
    keptLines.push(line);
  }
  return confirmed;
}
