# Reconcile SPEC-league-renewal against the spine

Spine: `ARCHITECTURE-SPINE.md` (not edited). Input: `_bmad-output/specs/spec-league-renewal/SPEC.md`.

Verdict: **gaps**.

A fact **carries** when a spine rule binds it, including by pinning an existing command or path so a later epic cannot replace it. A visual, copy, or layout fact **lands** when the spine defers it to `DESIGN.md` and `EXPERIENCE.md` (UI convention plus Deferred). A fact **drops** when two later epics could implement it differently. Drops are gaps.

"Player membership" is read as the existing league set: every membership except the superuser email, so a league admin is included. That reading is not a gap.

---

## CAP-1 — Off-season banner

Intent: after the current season's final week is scored, a league admin or the superuser can see that it is the off-season and start renewal from the league landing page.

| Fact | Result | Where |
| --- | --- | --- |
| The banner stays absent until that season's own final week has been scored. | Carries | AD-5. The banner calls the same season-over function as the renew guard. Over means that season's final week is in `finalizedCompetitionWeekNumbers`. An empty game list is not over. |
| The same rule covers a production league and a test league. | Carries | AD-5. Test final week is `simulationWeekCount` when set; otherwise 18. Production and test share the function. |
| Once the season is over, the banner is on the league landing page, `/leagues/[leagueId]`. | Carries | Structural seed: league landing reads season-over for the banner. Capability map: CAP-1 lives on league landing. |
| Only a league admin or the superuser sees the banner. Anyone else sees no banner. | **Drops** | AD-5 says the banner calls season-over. AD-6 limits who may run renew. Neither says who may see the banner. Before renew, a member still has current-season participation (AD-3, AD-4) and can open the landing page. One epic can show the banner to every viewer; another can hide it from non-admins. |
| Accent gold for the active color mode, and the action label "Renew league". | Lands | UI convention and Deferred: tokens, copy, and layout live in the UX docs. |
| Starting renewal is available from that landing banner. | Carries | Banner on the landing page, confirm named in the UI convention, `POST /api/leagues/[leagueId]/renewal` under AD-6. |
| After a successful renewal, the banner stays hidden until the next season's final week has been scored. | Carries | AD-2 (current season is the greatest year; next year is ended year plus one), AD-5 (banner follows season-over for that current season), AD-9 (the new season does not inherit a finalized or locked week). |

## CAP-2 — Confirm, invite, accept

Intent: a league admin or the superuser confirms renewal, and every non-admin member from the ended season receives the existing invitation email.

| Fact | Result | Where |
| --- | --- | --- |
| Renew asks the admin or superuser to confirm they intend to renew this league for the new season. The email sends only after that confirmation. | Carries the gate. Lands the sentence. | Capability map: "Confirm, invite, accept." UI convention names confirm and defers its copy and layout. AD-6 sends with `sendInvitationEmail` only after the renew transaction commits. |
| The existing invitation email sends only once for that ended season. | Carries | AD-6. The league-year unique key is the race lock. A second confirm sees the new season current and not over, and creates nothing and sends nothing. Deferred matches this when the first send fails: a second confirm must not send again. |
| Every non-admin member from the ended season is invited, including one who recorded no picks. | **Drops** | AD-6 invites "every non-admin member email" except the superuser. AD-3 writes an ended-year participation row for "every current player membership." Memberships are not deleted (AD-1), and a membership alone is not participation (AD-4). After the first renewal, someone who never accepted still has a membership and was not part of the ended season. A later epic can invite that leftover membership, or only people who already have an ended-season participation row. The no-picks inclusion itself is carried: neither rule filters on picks. The cohort boundary is not. |
| Every league admin stays a participant of the new season, with no invite and no acceptance. | Carries | AD-3 writes the new year only for role `ADMIN`. AD-6 invites non-admins only, so admins are not sent through accept. |
| A superuser is not invited, is not a participant, and cannot make a pick. | Carries | AD-6 excludes the superuser email. AD-3 gives a superuser no participation row. AD-4: a superuser is still not a participant and still cannot pick. AD-7: a superuser email cannot accept. |
| Everyone else is absent from the next season until they accept. | Carries | AD-3 does not write a new-year row for non-admins. AD-7 writes the accepting user's current-year participation inside the existing accept transaction. AD-4: opening the league requires current-season participation, so roster and access stay aligned. |
| A person who joins with an existing account is the same person the book already uses. | Carries | AD-3: accept does not create a `LeaguePerson` when that membership already has one. AD-1 does not delete `LeaguePerson` or `BookRow`. |
| A person who does not return remains in the book. | Carries | AD-1 does not delete `BookRow`, `LeaguePerson`, `LeagueMembership`, `Pick`, or `AuditLogEntry`. |

## CAP-3 — Year control

Intent: a signed-in user can review an earlier season they were a member of on standings, history, and results.

| Fact | Result | Where |
| --- | --- | --- |
| Standings, history (My Picks), and results each show a year control. | Carries the three pages. Lands placement. | AD-8 names those three pages and no others. History is the existing `/history` page; "My Picks" is that page's title, deferred with copy. "At the top right, aligned with the page title" is layout, deferred to the UX docs. |
| The control defaults to the current season year, including when this user was not a member of that year. | Carries | AD-8. Each page reads its own `seasonYear`. A missing or unlisted year is the current season year. The list always includes the current season year, not only years this user participated in. AD-2 defines which year is current. |
| Every other option is an earlier year this user was a member of this league, including a year with no picks. | Carries | AD-8 lists earlier years with a participation row for this user, plus earlier years with a `BookRow` on this user's `LeaguePerson`. AD-3 writes a participation row for a member with no picks, so a no-pick year is not dropped from the list. Imported years stay on the book path (constraint below). |
| Choosing a year shows that year's data on that page. A year that has a season is read from that season. | Carries for a year that has a `Season` row. | AD-8: a year with a `Season` row is read from `Pick` and that season's games. The pick-versus-book choice lives in one helper. |
| Standings includes that year's biggest loser. | **Drops** for a year that has a `Season` row. Carries for a book-only year. | AD-8 attaches `rankBiggestLosers` and the existing standings sort to "a year with no `Season` row." A Season year is only "read from `Pick` and that season's games." One epic can reuse today's biggest-loser ranking for that year; another can show records only. |
| Choosing a book-only year shows that year's data on history and on results, not only on standings. | **Drops** | AD-8 reads a year with no `Season` row from `BookRow`, then specifies standings sort and biggest-loser rank. It does not say what history or results show for that year. Those pages still offer the year (the list is shared). One epic can project the book row onto history and results; another can leave those pages empty. |
| Weekly commentary does not appear on these pages. | Carries | AD-8. Deferred repeats it: these three pages do not read commentary. |

The default-year sentence does not require a non-participant to open the league. AD-8 always lists the current year. AD-4 still requires current-season participation to open the league, which is the same "absent until they accept" rule as CAP-2. A superuser is the viewer who can open the league with no participation row; their list still defaults to the current year. That pair carries. It is not a gap.

## CAP-4 — Rename

Intent: a league admin or the superuser can change the league's name from league settings.

| Fact | Result | Where |
| --- | --- | --- |
| An edit icon beside the League name value on league settings opens a modal. | Lands | Layout and copy. UI convention: the name editor follows `DESIGN.md`. Capability map places CAP-4 on the settings name patch. |
| Saving a new unique name stores it. A blank name, or a name another league already has, is not saved. | Carries | AD-10. Server trims, rejects blank, rejects a name another league has. The existing unique constraint is the race lock. Conventions: 409 when the name is taken. |
| The stored name shows everywhere it is used, including the landing title. | Carries | AD-10. |
| Who may rename: a league admin or the superuser. | Carries | AD-10. |

## Constraints

| Fact | Result | Where |
| --- | --- | --- |
| Renewal keeps this same league and does not create a second league record. | Carries | AD-1. Renewal appends a `Season`. It does not insert a `League`. |
| Renewal reuses the existing invitation email and accept path. | Carries | AD-6 uses the existing token, TTL, template, and accept path, and sends with `sendInvitationEmail`. AD-11: existing Resend invitation send. AD-7: no new invitation template. |
| An address that already has an account signs in, or accepts immediately if already signed in as that email, or is told to switch accounts if signed in as someone else, then joins. A new address creates an account. | Carries by reference | AD-6 and AD-7 pin the existing accept path and forbid a second signup path. Those branches stay the current accept behavior. They are not restated, and a later epic cannot replace them. |
| A superuser email cannot accept an invitation. | Carries | AD-7. |
| Renewal does not drop this league's book. Imported years stay, including people who do not come back. | Carries | AD-1 does not delete book, person, membership, or pick rows. AD-8 still lists earlier `BookRow` years. |
| A returning person stays the person those rows already belong to. | Carries | AD-3: accept does not create a person when the membership already has one. AD-1 does not delete `LeaguePerson`. |
| Standings, history, and results may show a past season of this league. That overrides the commentary spec for those three pages. | Carries | AD-8 allows an earlier participation year or book year on those pages. Deferred: the commentary spec file is not edited here. The override is the page behavior, which AD-8 binds. |
| Weekly commentary still does not appear on a member page. | Carries for the pages this spec names | The non-goal limits that prohibition to standings, history, and results. AD-8 binds those three. |

## Non-goals

| Fact | Result | Where |
| --- | --- | --- |
| A new invitation email or a second signup path. | Carries | AD-6 and AD-7. |
| Adding non-admin members to the next season automatically. | Carries | AD-3 writes the new year only for role `ADMIN`. Others join through accept (AD-7). |
| A year control on picks, rules, admin, invites, settings, or the landing page. | Carries | AD-8. |
| Changing how weekly commentary is written. | **Drops** | Deferred says the commentary spec file is not edited, and AD-8 says these pages do not read commentary. Neither freezes the write path. A year-review epic can change how commentary is written; another can leave the writer untouched. |
| Weekly commentary on standings, history, or results. | Carries | AD-8. |
| A paid or subscription renewal. | **Drops** | No rule says renewal is not a purchase. AD-11 forbids a new provider and a new env var, which blocks a new billing vendor, and still allows a paid or subscription gate that does not add one. AD-6 should say the confirm commits the season and does not charge or record a subscription. |
| Editing league type or any other settings field from the rename. | Carries | AD-10 updates `League.name` and no other league column. |

## Success signal

Each clause restates a fact above. None adds a new rule.

| Clause | Result |
| --- | --- |
| After the final week is scored, a league admin sees the gold banner on the league page and a member does not. | Timing carries (AD-5). Gold lands (UX docs). Audience **drops** (same CAP-1 gap; AD-5). |
| They confirm renewal for the new season, and the existing invite goes once to every non-admin member from that season. | Confirm gate carries; wording lands. Once carries (AD-6). "From that season" **drops** (same CAP-2 cohort gap; AD-6). |
| League admins stay participants without an invite. | Carries (AD-3, AD-6). |
| Superusers are not invited. | Carries (AD-6). |
| Nobody else is in the next season until they accept, and a returning person is still the person in the book. | Carries (AD-3, AD-4, AD-7, AD-1). |
| The banner stays hidden until that next season's final week is scored. | Carries (AD-2, AD-5, AD-9). |
| On standings, history, and results, an earlier year this user was a member of is selectable at the top right and shows that year. | Pages, list, and season-year read carry (AD-8). Top-right placement lands. Book-only history and results **drop** (AD-8). |
| A league admin or the superuser saves a new unique league name from the edit icon beside the League name on settings, and the league shows it. | Save, uniqueness, and display carry (AD-10). Edit icon and placement land. |

## Gaps

1. **Banner audience.** Spec: only a league admin or the superuser sees the off-season banner; anyone else sees none. AD-5 should carry that. It currently binds when the banner's season is over, not who it is shown to.
2. **Ended-season cohort.** Spec: invite every non-admin member from the ended season, including a member with no picks. AD-6 should carry that set. As written it invites every non-admin membership email, and AD-3 can write an ended-year participation row for every current player membership. People who still have a membership and were not in the ended season get included.
3. **Biggest loser on a season year.** Spec: standings includes that year's biggest loser. AD-8 should carry that for a year that has a `Season` row. It names `rankBiggestLosers` only for a year with no `Season` row.
4. **Book-only history and results.** Spec: choosing an earlier year shows that year's data on history and on results. AD-8 should carry the book-year projection for those pages. It only states a standings aggregate for a year with no `Season` row.
5. **Paid or subscription renewal.** Spec non-goal. AD-6 should carry that renew does not charge and does not record a subscription. AD-11 only blocks a new provider and a new env var.
6. **Commentary writes.** Spec non-goal: do not change how weekly commentary is written. AD-8 should carry that the write path stays as it is. The spine only says these three pages do not read commentary and that the commentary spec file is not edited.

## Spine rules that do not drop a spec fact

These are tighter than the spec. They are not gaps.

- AD-6 does not use `POST /api/leagues/[leagueId]/invitations` and does not apply the already-a-member rejection, so existing members can still be invited. Accept stays the existing path.
- AD-9 starts the new season unopened (`firstCompetitionWeek` 1, test `simulationWeekCount` copied, lock and sim fields null). Picks stay closed until the existing pre-season init. The spec does not ask renewal to open picks.
- AD-11 keeps the request path, Resend, Prisma on Neon, and Vercel, with no new provider or env var.
- The process-clock January label stays deferred. The spec does not ask renewal to fix it.
- A dedicated resend after a committed renew whose email failed is deferred. The spec asks for one send, which AD-6 already enforces.
