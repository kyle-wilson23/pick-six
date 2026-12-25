import { yearsOnViewThroughDigest } from "@/lib/commentary/count-claim";
import { QUIET_WEEK_SENTENCE } from "@/lib/commentary/quiet-week";
import type { CommentaryWeekViewRow } from "@/lib/commentary/week-view";

export const COMMENTARY_FAILURE_MODES = [
  "line-cap",
  "padding",
  "banned-phrase",
  "unnamed-years",
  "model-quiet-week",
  "lone-current-season",
  "checker-leak",
  "repeated-fact",
  "dated-lone-score",
  "lone-past-score",
  "ordinary-one-point",
  "playing-for",
  "missing-year-to-date",
  "year-to-date-not-first",
  "same-week-skipped",
] as const;

export type CommentaryFailureMode = (typeof COMMENTARY_FAILURE_MODES)[number];

export type CommentaryGradeContext = {
  digestYear?: number;
  digestWeek?: number;
  book?: CommentaryWeekViewRow[];
};

export type CommentaryGradeFailure = {
  mode: CommentaryFailureMode;
  sentence: string | null;
};

export type CommentaryGrade = {
  ok: boolean;
  failures: CommentaryGradeFailure[];
};

const MAX_STORED_LINES = 3;

const BANNED_PHRASE = /league history|all-time/i;

const YEAR_COMPARISON =
  /\b(last|next|previous|prior) year\b|\byears? ago\b|\ba year (earlier|later|before|after)\b/i;

const SINGLE_RESULT_TEMPLATE =
  /\b(?:won|lost|tied) in \d{4},?\s+week \d+,?\s+(?:(?:playing|played|plays) for \S+\s+(?:with|for)|on \S+\s+for|(?:with|using|by selecting|picked) \S+\s+(?:with|for))\s+\d+\s+points?\b/i;

const WIDER_THAN_ONE_RESULT = /\bin a row\b|\bstraight\b|\bhighest\b|\blowest\b|\bonly\b/i;

const SCORED_SINGLE_RESULT =
  /\bscored\s+\d+\s+points?\s+(?:on|with|using|by selecting|picked)\s+\S+\s+in\s+week\s+\d+\s+of\s+\d{4}\b/i;

const TWO_POINT_WIN =
  /\b(?:scored\s+a\s+)?(?:2[\s-]point|two-point)\s+win\b/i;

const DATED_SINGLE_RESULT =
  /^(?:In\s+)?\d{4},?\s+week\s+\d+,?\s+[A-Z][\w'’.-]*(?:\s+[A-Z][\w'’.-]*){0,3}\s+scored\s+\d+\s+points?\s+(?:on|with|using|by selecting|picked)\s+[A-Za-z]+\.?$/;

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

function loneTwoPointWin(sentence: string): boolean {
  if (WIDER_THAN_ONE_RESULT.test(sentence)) return false;
  if (new Set(citedYears(sentence)).size >= 2) return false;
  if (severalPeopleOrCrowd(sentence)) return false;
  if (!namesOneWeekAndOneYear(sentence)) return false;
  return TWO_POINT_WIN.test(sentence);
}

const PLAYING_FOR = /\b(?:playing|played|plays) for\b/i;

const YEAR_THEN_WEEK = /\b(\d{4}),?\s+week\s+(\d+)\b/gi;
const WEEK_THEN_YEAR = /\bweek\s+(\d+)\s+(?:of|in)\s+(\d{4})\b(?!,?\s+week\s+\d)/gi;

function citedYears(sentence: string): number[] {
  return [...sentence.matchAll(/\b(\d{4})\b/g)].map((match) => Number(match[1]));
}

function namesFourDigitYear(sentence: string): boolean {
  return /\b\d{4}\b/.test(sentence);
}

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

function digestYearRowsThroughWeek(
  book: CommentaryWeekViewRow[],
  digestYear: number,
  digestWeek: number,
): boolean {
  return book.some((row) => row.year === digestYear && row.week <= digestWeek);
}

function earlierYearOnView(onView: ReadonlySet<number>, digestYear: number): boolean {
  for (const year of onView) {
    if (year < digestYear) return true;
  }
  return false;
}

function earlierYearHasDigestWeek(
  book: CommentaryWeekViewRow[],
  digestYear: number,
  digestWeek: number,
): boolean {
  return book.some((row) => row.year < digestYear && row.week === digestWeek);
}

function namesDigestWeekAsSpanEnd(sentence: string, digestWeek: number): boolean {
  const week = String(digestWeek);
  return (
    new RegExp(`\\bthrough week ${week}\\b`, "i").test(sentence) ||
    new RegExp(`\\bweeks 1 through ${week}\\b`, "i").test(sentence) ||
    new RegExp(`\\bweek 1 to ${week}\\b`, "i").test(sentence)
  );
}

function isYearToDateLine(
  sentence: string,
  onView: ReadonlySet<number>,
  digestYear: number,
  digestWeek: number,
): boolean {
  const years = citedYears(sentence);
  if (!years.includes(digestYear)) return false;
  if (!namesEarlierYear(years, onView, digestYear)) return false;
  return namesDigestWeekAsSpanEnd(sentence, digestWeek);
}

function isSameWeekEarlierYearFact(
  sentence: string,
  onView: ReadonlySet<number>,
  digestYear: number,
  digestWeek: number,
): boolean {
  if (isYearToDateLine(sentence, onView, digestYear, digestWeek)) return false;
  if (!namesEarlierYear(citedYears(sentence), onView, digestYear)) return false;
  return new RegExp(`\\bweek\\s+${digestWeek}\\b`, "i").test(sentence);
}

function yearToDateFailures(
  sentences: readonly string[],
  context: CommentaryGradeContext,
): CommentaryGradeFailure[] {
  const { book, digestYear, digestWeek } = context;
  if (book == null || digestYear == null || digestWeek == null) return [];
  const onView = yearsOnView(book, digestYear, digestWeek);
  if (onView == null) return [];
  if (!digestYearRowsThroughWeek(book, digestYear, digestWeek)) return [];
  if (!earlierYearOnView(onView, digestYear)) return [];

  const failures: CommentaryGradeFailure[] = [];
  const yearToDateIndex = sentences.findIndex((sentence) =>
    isYearToDateLine(sentence, onView, digestYear, digestWeek),
  );
  if (yearToDateIndex === -1) {
    failures.push({ mode: "missing-year-to-date", sentence: sentences[0] ?? null });
    return failures;
  }
  if (yearToDateIndex !== 0) {
    failures.push({
      mode: "year-to-date-not-first",
      sentence: sentences[yearToDateIndex] ?? null,
    });
  }
  if (!earlierYearHasDigestWeek(book, digestYear, digestWeek)) return failures;

  let sameWeekSeen = false;
  for (let i = yearToDateIndex + 1; i < sentences.length; i += 1) {
    const sentence = sentences[i] ?? "";
    if (isYearToDateLine(sentence, onView, digestYear, digestWeek)) continue;
    if (isSameWeekEarlierYearFact(sentence, onView, digestYear, digestWeek)) {
      sameWeekSeen = true;
      continue;
    }
    if (!sameWeekSeen) {
      failures.push({ mode: "same-week-skipped", sentence });
      break;
    }
  }
  return failures;
}

function mentionsOrdinaryPoint(sentence: string): boolean {
  return /\b(?:1|one)[\s-]?points?\b/i.test(sentence);
}

const SCORED_ONE_POINT =
  /\b(?:scored|scores|scoring|earned|earns|earning|got|gets|took|takes|posted|collected|recorded|banked|notched|finished|won|wins|winning|picked|picks|picking|had|has|having|went|goes|going)\b[^.!?]*?(?:\b(?:1|one)[\s-]?points?\b)/i;

function crowdOfPeople(sentence: string): boolean {
  if (/\b(?:players|people|player)\b/i.test(sentence)) return true;
  if (/\bvarious teams\b/i.test(sentence)) return true;
  const nameList = sentence.match(/\b[A-Z][a-z]+,/g);
  return (nameList?.length ?? 0) >= 2;
}

const OTHER_RESULT_OR_MARGIN =
  /\b(?:[2-9]|two|three)[\s-]?points?\b|\b(?:0|zero|no)[\s-]?points?\b|\b(?:lost|miss|missed|misses|missing)\b|\b(?:lead|leads|led|margin|gap|ahead|behind|trail|trails|trailed|fewer|more than)\b|\bby (?:1|one) points?\b/i;

const SPAN_OR_EXTREME = /\b(?:streak|weeks|highs?|lows?)\b/i;

function namesTwoWeeks(sentence: string): boolean {
  const weeks = [...sentence.matchAll(/\bweek\s+(\d+)\b/gi)].map((match) => match[1]);
  return new Set(weeks).size >= 2;
}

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

function yearsOnView(
  book: CommentaryWeekViewRow[] | undefined,
  digestYear: number | undefined,
  digestWeek: number | undefined,
): Set<number> | null {
  if (book == null || digestYear == null || digestWeek == null) return null;
  return yearsOnViewThroughDigest(book, { year: digestYear, week: digestWeek });
}

function namesEarlierYear(
  years: number[],
  onView: ReadonlySet<number>,
  digestYear: number,
): boolean {
  return years.some((year) => year < digestYear && onView.has(year));
}

function sentencePairs(sentence: string): Set<string> {
  const pairs = new Set<string>();
  for (const match of sentence.matchAll(YEAR_THEN_WEEK)) {
    pairs.add(`${match[1]}\u0000${match[2]}`);
  }
  for (const match of sentence.matchAll(WEEK_THEN_YEAR)) {
    pairs.add(`${match[2]}\u0000${match[1]}`);
  }
  return pairs;
}

function sharesPair(left: Set<string>, right: Set<string>): boolean {
  for (const pair of left) {
    if (right.has(pair)) return true;
  }
  return false;
}

function normalizedSentence(sentence: string): string {
  return sentence.toLowerCase().replace(/\s+/g, " ").trim();
}

function isQuietWeekNote(sentences: readonly string[]): boolean {
  return sentences.length === 1 && sentences[0] === QUIET_WEEK_SENTENCE;
}

function sentenceLevelLeak(
  sentence: string,
  context: CommentaryGradeContext,
): boolean {
  if (sentence.trim() === "") return true;
  if (sentence === QUIET_WEEK_SENTENCE) return true;
  if (BANNED_PHRASE.test(sentence)) return true;
  if (loneSingleResultTemplate(sentence)) return true;
  if (ordinaryOnePointWeek(sentence)) return true;
  if (!namesFourDigitYear(sentence) && YEAR_COMPARISON.test(sentence)) return true;
  const years = citedYears(sentence);
  const onView = yearsOnView(context.book, context.digestYear, context.digestWeek);
  if (onView != null && context.digestYear != null) {
    if (years.includes(context.digestYear) && !namesEarlierYear(years, onView, context.digestYear)) {
      return true;
    }
    if (years.some((year) => !onView.has(year))) return true;
  }
  return false;
}

/**
 * Deterministic sentence-level checks on a stored or fixture note.
 * Cited cells stay in the checker; this scores the text the run stored.
 */
export function gradeCommentaryNote(
  sentences: readonly string[],
  context: CommentaryGradeContext = {},
): CommentaryGrade {
  const failures: CommentaryGradeFailure[] = [];

  if (isQuietWeekNote(sentences)) {
    return { ok: true, failures };
  }

  if (sentences.length === 0) {
    failures.push({ mode: "padding", sentence: null });
    return { ok: false, failures };
  }

  if (sentences.length > MAX_STORED_LINES) {
    failures.push({ mode: "line-cap", sentence: null });
  }

  if (sentences.some((sentence) => sentence.trim() === "")) {
    failures.push({ mode: "padding", sentence: null });
  }

  if (sentences.includes(QUIET_WEEK_SENTENCE)) {
    failures.push({ mode: "model-quiet-week", sentence: QUIET_WEEK_SENTENCE });
    failures.push({ mode: "padding", sentence: QUIET_WEEK_SENTENCE });
  }

  for (let i = 0; i < sentences.length; i += 1) {
    const sentence = sentences[i] ?? "";
    if (BANNED_PHRASE.test(sentence)) {
      failures.push({ mode: "banned-phrase", sentence });
    }
    if (!namesFourDigitYear(sentence) && YEAR_COMPARISON.test(sentence)) {
      failures.push({ mode: "unnamed-years", sentence });
    }
    if (DATED_SINGLE_RESULT.test(sentence.trim())) {
      failures.push({ mode: "dated-lone-score", sentence });
    }
    if (SCORED_SINGLE_RESULT.test(sentence) && new Set(citedYears(sentence)).size < 2) {
      failures.push({ mode: "lone-past-score", sentence });
    }
    if (loneTwoPointWin(sentence)) {
      failures.push({ mode: "lone-past-score", sentence });
    }
    if (ordinaryOnePointWeek(sentence)) {
      failures.push({ mode: "ordinary-one-point", sentence });
    }
    if (PLAYING_FOR.test(sentence)) {
      failures.push({ mode: "playing-for", sentence });
    }
    if (
      context.digestYear != null &&
      citedYears(sentence).includes(context.digestYear) &&
      !citedYears(sentence).some((year) => year < context.digestYear!)
    ) {
      failures.push({ mode: "lone-current-season", sentence });
    }
    if (sentenceLevelLeak(sentence, context) && sentence !== QUIET_WEEK_SENTENCE) {
      failures.push({ mode: "checker-leak", sentence });
    }

    for (let j = i + 1; j < sentences.length; j += 1) {
      const other = sentences[j] ?? "";
      if (normalizedSentence(sentence) === normalizedSentence(other)) {
        failures.push({ mode: "repeated-fact", sentence });
        continue;
      }
      if (sharesPair(sentencePairs(sentence), sentencePairs(other))) {
        failures.push({ mode: "repeated-fact", sentence });
      }
    }
  }

  failures.push(...yearToDateFailures(sentences, context));

  return { ok: failures.length === 0, failures };
}

export function formatCommentaryGrade(grade: CommentaryGrade): string {
  if (grade.ok) return "pass";
  return grade.failures
    .map((failure) =>
      failure.sentence == null ? failure.mode : `${failure.mode}: ${failure.sentence}`,
    )
    .join("; ");
}
