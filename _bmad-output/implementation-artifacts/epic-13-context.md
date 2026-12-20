# Epic 13 Context: Review an earlier season

<!-- Generated from planning artifacts. Regenerate with compile-epic-context if planning docs change. -->

## Goal

A signed-in user can open an earlier year they belonged to this league on standings, history (My Picks), and results, including a year with no picks and a year that exists only in the book. Each of those pages shows that year's own data, standings includes that year's biggest loser, and weekly commentary stays off. Picks, rules, admin, invites, settings, and the league landing page get no year control. A returning member who has not accepted the new season can still open the league for the years they were in, and never sees a year they did not accept.

## Stories

- Story 13.1: Review an earlier year on standings
- Story 13.2: Review an earlier year on My Picks
- Story 13.3: Review an earlier year on results
- Story 13.4: Let a returning member who has not accepted review past years

## Requirements & Constraints

- Standings, My Picks, and Results each show a year control at the top right, aligned with the page title. Default is the current season year, including when this user was not a member that year. Every other option is an earlier year this user was a member of this league, including a year with no picks. A year they were not in is not listed.
- Choosing a year shows that year's data on that page only. Each page keeps its own year. The choice is not stored on the user and is not copied to the other two pages.
- Standings includes that year's biggest loser. Weekly commentary does not appear on these three pages. Past-season review here overrides the earlier rule that member pages stay on the current season. Do not edit the commentary spec, and do not change how commentary is written.
- Empty years reuse existing empty states. A membership year with no picks still appears in the control.
- A returning member who has not accepted the new season can open the league and see the years they were in. The new season, and any later year they did not accept, is never listed or shown. Their default year is their most recent year. The landing page tells them they have not joined this season. Picks, rules, admin, invites, and settings stay closed, and they stay off the roster. After they accept, they get the normal member view. This replaces the earlier rule that they cannot open the league at all.
- A membership with no participation row for any year and no book row on its person still cannot open the league. Superuser, league admin, and accepted-member access stay unchanged.
- Write no book rows. Delete no league, membership, person, pick, book, or audit data. Add no new route, table, email, or env var for the returning-member path.

## Technical Decisions

- Current season is the `Season` with the greatest `nflSeasonYear` for that league. Do not use `getCurrentNflSeasonYear` for year reads.
- Participation is one row per membership per season year, including a year with no picks.
- Each of the three pages keeps the chosen year only in that page's `seasonYear` query param. A missing or unlisted year is the current season year, except for a returning member who has not accepted: then it is their most recent listed year.
- Year list: current season year, plus earlier years with a participation row, plus earlier years with a `BookRow` on this user's `LeaguePerson`. For a returning member who has not accepted, omit the current season year.
- A year with a `Season` row reads picks. Standings lists only memberships with a participation row for that year. History lists only this user's picks. A year with no `Season` row reads `BookRow`. Standings lists persons with a book row that year. History lists only this user's book rows, or the existing empty state.
- Results reads that league and year through `resolveGamesForLeague`, so a test league stays on its sim slate, or the existing empty results state when that slate is absent.
- Biggest loser comes from `rankBiggestLosers` for either store.
- A non-superuser without current-season participation cannot open the league until returning-member access ships; after that they open it only for years they were in. Accept still writes the new year's participation on the same membership. Superuser stays a non-participant and cannot pick.
- Year helper lives under `src/lib/league/` with current season and participation. Standings, history, and results read it. Tests sit next to helpers. New layout uses MUI `Stack`. Do not upgrade the installed stack.

## UX & Interaction Patterns

- Year control is a select on the title row, end-aligned. Fill paper `#1E1E1E`, 1px overlay `#333333` border, 16px radius, 48px height. Visible value is the season year. Accessible name is "Season". History title is **My Picks**.
- Below 768px the title takes the first line and the control wraps under it, still end-aligned. From 768px up it stays on the title row.
- Opens with Enter, Space, or a tap. Arrow keys move through years. Escape closes without changing the year. Focus is a 2px emerald outline with 2px offset. Touch targets at least 44px. A polite live region announces "Showing {year}." when the year changes.
- Cold load shows a skeleton of the title and first block. The year control appears only once the year list is known.
- Do not restyle the product. Inherit MUI and the UX specification. Inter only. Tabular figures. Light mode does not change the year control. WCAG 2.1 Level A.

## Cross-Story Dependencies

- Epic 12's participation table, current-season helper, and accept-writes-participation path are prerequisites.
- Stories 13.1–13.3 share one year control and one year-list helper. Build that helper once.
- Story 13.4 builds after 13.1–13.3, reuses their year control, and replaces the Epic 12 rule that a non-accepter cannot open the league.
- Imported book years from Epic 11 must remain readable. A year with no `Season` row is shown from `BookRow`.
- Epic 14 rename is independent of year review.
