# Experience reconcile — League renewal

Compared `EXPERIENCE.md` to `ARCHITECTURE-SPINE.md` in this folder. Neither file was edited.

A gap counts only when no AD, convention, or Deferred line binds the behavior and two later epics could ship it differently. Visual tokens, microcopy wording, focus rings, and breakpoints are out of scope: Deferred sends tokens, copy, and layout to the UX docs. Rules the spine states on purpose, including ones entailed by an AD, are not misses.

**8 real misses.**

## 1. Who sees the renew banner

- **Experience location:** Component `renew-banner`; states "Off-season, league admin or superuser" and "Off-season, member"; Foundation (superuser gets the same banner); CAP-1 flow (superuser gets the same climax).
- **Dropped:** The audience. AD-5 binds when the banner and the renew guard call the season-over function. AD-6 binds who may run the command (league admin or superuser). AD-4 binds who may open the league. No rule binds who may see the banner.
- **Implementers diverge:** Yes. One landing shows **Renew league** only to a league admin or the superuser, and a member sees the title and roster with no banner. Another shows the banner to every person who can open the league, and a member who presses it gets 403. A third shows it only when `isAdmin` is true, so the superuser never gets the climax AD-6 allows.

## 2. The test-league banner stays distinct

- **Experience location:** `renew-banner` — "The test-league banner, when present, stays and stays distinct." State "Test league" — "The rehearsal banner stays." Kept from the product: the info treatment of a test league.
- **Dropped:** Preservation of the existing rehearsal banner as a second element. AD-5 shares the scored-week rule between production and test for the renew banner. The seed's single banner node is the renew banner. Nothing says the rehearsal banner remains beside it.
- **Implementers diverge:** Yes. One leaves the rehearsal banner in place and adds the renew banner under the title when that season is over. Another replaces the rehearsal banner with the renew banner, or hides the rehearsal banner while the renew banner is up.

## 3. Confirm dialog state, including failure and in-flight cancel

- **Experience location:** States "Confirm open", "Confirm failed", "Confirm dismissed"; CAP-2 failure rows; Voice row "After a failed confirm" (the behavior, not the sentence).
- **Dropped:** The client state machine. AD-6 binds the server: a failed transaction leaves the ended season, and a second confirm of a completed renewal creates nothing and sends nothing. Deferred binds a Resend failure after commit (the season stays renewed; do not send again). AD-11 runs renewal only in the confirm request. None of these say the dialog stays open on failure, closes on success, disables the primary action while the request is in flight, or keeps **Cancel** available until success.
- **Implementers diverge:** Yes. One keeps the dialog open on a failed transaction, disables the primary action in flight, and leaves **Cancel** usable until the request succeeds. Another closes the dialog on failure and asks the admin to open it again from the banner. A third disables **Cancel** once the request starts, or closes on **Cancel** during flight while the request still commits and sends. The race lock stops a double insert. It does not make dismiss-during-flight send nothing.

Dismiss with no request in flight is not this miss. No confirm request means no commit and no send, the season stays over, and AD-5 still shows the banner.

## 4. The year choice is kept on that page for the visit

- **Experience location:** State "Earlier membership year" — "The other two pages keep their own selection. The choice is kept on that page for the visit and is not written into the other pages." CAP-3 climax: History and Results still show whatever year each page has selected.
- **Dropped:** Visit retention. AD-8 binds the non-sharing half: each of the three pages reads `seasonYear` from its own query string, and a missing or unlisted year is the current season year. It does not bind remembering that page's choice for the rest of the visit after the param is gone.
- **Implementers diverge:** Yes. One remembers 2022 on Standings for the visit, including after a trip to History and back, and does not copy 2022 onto History or Results. Another follows AD-8 literally: the return link has no `seasonYear`, so Standings snaps back to the current season. Both honor per-page query strings.

## 5. Member rename affordance, and a rejected name stays typed

- **Experience location:** State "Settings, member"; `league-name-editor` — "A league admin or the superuser can open it." State "Name blank or taken" — "Not saved. The field keeps what they typed." CAP-4 steps 2 and 5 (the field opens with the current name; a blank or taken name is not saved and the inline error appears).
- **Dropped:** Who is offered the editor, and what the open editor does with a rejection. AD-10 binds who may write `League.name` (league admin or superuser), trim, blank rejection, and the unique-name lock. The convention's 403 covers a non-admin PATCH. The landing title staying unchanged is entailed: a rejected write does not change the stored name. Nothing binds a member seeing the name on settings with no edit icon, the field opening on the current name, or the dialog staying open with the typed value after blank or taken.
- **Implementers diverge:** Yes. One shows settings to a member with the name and no edit icon, opens the editor on the current name, and on 400 or 409 leaves that dialog open with what they typed. Another keeps settings admin-only, so a member never sees the name there. A third shows the icon to every member and relies on 403, or clears the field and closes the dialog on a duplicate.

## 6. One dialog at a time

- **Experience location:** Information Architecture — "One dialog at a time. **renew-confirm** and **league-name-editor** never stack." Kept from the product: one dialog at a time.
- **Dropped:** The single-dialog rule. The capability map puts confirm on the landing page and rename on settings, which keeps that pair apart only when an epic respects the split. Settings already has permanent delete, a second dialog on the rename surface. No AD, convention, or Deferred line says opening one dialog closes another.
- **Implementers diverge:** Yes. One uses a single dialog slot, so the name editor and permanent delete cannot stack, and confirm cannot sit on top of another league dialog. Another mounts both settings dialogs, or keeps confirm mounted in the league shell while the name editor is open.

## 7. Permanent delete stays the existing control

- **Experience location:** Information Architecture — "Permanent delete stays the existing high-friction control on Settings." Kept from the product: permanent delete unchanged.
- **Dropped:** The preservation constraint. AD-10 stops the rename command from writing any column but `League.name`. It does not say the delete control on that page stays as it is.
- **Implementers diverge:** Yes. One adds the name editor and leaves the existing delete dialog alone. Another rebuilds settings and lowers the delete friction, moves it, or drops it.

## 8. Banner and year control wait until their data is known

- **Experience location:** State "Cold load" — "The banner and the year control appear only once their data is known."
- **Dropped:** The loading gate. AD-5 and AD-8 bind the decided values (season-over; the year list and the selected year). They do not bind withholding the controls until those reads return. The skeleton shape is layout and is not this miss.
- **Implementers diverge:** Yes. One renders no renew banner and no year control until season-over and the year list are known. Another paints **Renew league** immediately and hides it if the season is not over, or shows a year control on the process clock and then corrects it to the league's current season.

## Checked and not counted

**Confirm cancel (no request in flight).** **Cancel** sends nothing and the banner remains. AD-11 runs renewal only in the confirm request. AD-6 sends only after that transaction commits. A dismiss that does not fire the request leaves the ended season, so AD-5 still shows the banner. In-flight **Cancel** is miss 3, not this case.

**Banner lifetime, once the audience is known.** Shown only after that season's own final week is scored, for a production league and a test league. Hidden after a successful renewal until the next season's final week is scored. AD-5 is the shared season-over function (test week is `simulationWeekCount` when set, otherwise 18; an empty game list is not over). AD-2 makes the new season the current season. AD-6 refuses unless the current season is over, so a second confirm does not renew again. AD-9 leaves the new season unopened. Deferred keeps a post-commit mail failure from rolling the season back and from sending on a second confirm.

**Year selection is not shared, and empty years stay selectable.** AD-8 gives standings, history, and results each their own `seasonYear`. The list is the current season year, plus earlier participation years, plus earlier book years on this user's `LeaguePerson`. A year with no picks is still listed. A year with neither participation nor a book row is not. A missing or unlisted year reads as the current season. The current season year is in the list even when this person has no picks. Standings for a season year reads `Pick` and that season's games on the existing page, which is what carries that year's biggest loser; a book year is aggregated with the existing standings sort and `rankBiggestLosers`. Weekly commentary is not read (AD-8 and Deferred). The year control is not added to picks, rules, admin, invites, settings, or the landing page.

**Empty states.** History, results, and standings already render their empty states when that year's read is empty. The seed sends the three pages through the year helper rather than a new empty treatment. A different empty message would be copy or layout, which this pass ignores.

**Who may rename.** AD-10: a league admin or the superuser, name only, trim, reject blank, reject a name another league has, unique constraint as the race lock, stored name shown everywhere including the landing title. The member-facing control and the rejected draft are miss 5.

**Accept paths.** AD-6 creates invitation rows on the existing token, TTL, template, and accept path, and does not apply the already-a-member rejection at invite time. AD-7 writes current-season participation inside `acceptLeagueInvitation`, refuses a superuser email, and adds no second signup path and no new template. AD-3 does not create a person when that membership already has one, and writes the new year only for role `ADMIN`. AD-1 does not delete membership, person, pick, or book rows, so someone who does not return stays in the book and imported years stay. Sign in, accept immediately when already that email, switch accounts when signed in as someone else, and create an account for a new address are that existing path.

**Also bound, so not misses.** Same league, no deleted identity rows (AD-1). Current season is the latest `nflSeasonYear`; the next year is the ended year plus one; the process clock stays off page reads (AD-2, Deferred). Participation is the roster, including a member with no picks; a superuser gets no row, is not invited, and cannot pick (AD-3, AD-4, AD-6). Non-admins are absent until they accept; admins stay and can administer (AD-3, AD-4). One migration, existing Resend send, no new provider or env var (AD-11). Picks for the new year stay closed until the existing pre-season init (AD-9, Deferred).

**Set aside for this pass.** Button gold, emerald confirm and rename, focus outline, focus trap, focus return, live-region wording, accessible names, contrast, 44px targets, skeletons' shape, dialog full-screen versus centered, tab placement, and the 768px breakpoint. Keyboard activation that only fires the same command (Enter on **Renew league**, Enter saving a non-empty unique name, Escape closing a list or dialog without a write, arrows moving through years) does not change the ledger once miss 3 and miss 5 are fixed. Pull-to-refresh and swipe are not a second path unless an epic makes them one; the spine's commands remain the writes.
