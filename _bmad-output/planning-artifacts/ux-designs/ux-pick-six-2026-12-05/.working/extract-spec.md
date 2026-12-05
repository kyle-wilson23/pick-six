# Spec extract — League renewal

Sources: `_bmad-output/specs/spec-league-renewal/SPEC.md` (`SPEC-league-renewal`) and `.memlog.md` (topic League renewal, updated 2026-12-05T15:54). Names are copied from those files. `SPEC.md` is the contract. Section 9 is the memlog residue that contract does not fully carry.

## 1. What this spec is

A finished season cannot be opened into the next one, and players cannot review an earlier year on standings, history, or results. The commissioner needs to invite last season's members into the next season, keep administering it while they are away, keep the book weekly commentary already uses, and edit the league name. The commentary spec left renewal for later, required the imported years to survive it, and is overridden here for past-season review on standings, history, and results.

## 2. Actors and their jobs

- **Commissioner** — named in the Why: invite last season's members into the next season, keep administering it while they are away, and keep the book weekly commentary already uses. The league name needs to be editable.
- **League admin** — sees that it is the off-season and starts a renewal; confirms renewal for the new season; stays a participant of the next season with no invite and no acceptance; changes the league name from league settings.
- **Superuser** — same banner, renewal, and rename access as a league admin. Not invited, does not appear as a participant, and cannot make a pick. A superuser email cannot accept an invitation.
- **Non-admin member** from the ended season — receives the existing invitation email, including one who recorded no picks. Absent until they accept.
- **Signed-in user** — reviews an earlier season they were a member of on standings, history, and results.
- **Member** — the success signal says a member does not see the gold banner. "Anyone else" sees no banner.
- **Person who joins with an existing account** — the same person the book already uses.
- **Person who does not return** — remains in the book.
- Accept path: an address that already has an account; a person already signed in as that email; a person signed in as someone else; a new address.

The Why says "commissioner." Capabilities, constraints, and the success signal say "league admin" and "superuser." The files do not define one term as the other.

## 3. In-scope behavior

### CAP-1 — Off-season banner and start renewal

After the current season's final week has been scored, a league admin or the superuser can see that it is the off-season and start a renewal from the league landing page.

The banner is absent until that season's own final week has been scored, for a production league and for a test league. Once it has, only a league admin or the superuser sees it on `/leagues/[leagueId]`. It uses the existing accent gold for the active color mode and has a **Renew league** action. Anyone else sees no banner. After a successful renewal, the banner stays hidden until the next season's final week has been scored.

### CAP-2 — Confirm renewal and invite

A league admin or the superuser can confirm a renewal for the new season so every non-admin member from the ended season receives the existing invitation email.

**Renew league** asks them to confirm they intend to renew this league for the new season. The existing invitation email sends only after that confirmation, and only once for that ended season. Every non-admin member from the ended season is invited, including one who recorded no picks. Every league admin stays a participant with no invite and no acceptance. A superuser is not invited, does not appear as a participant, and cannot make a pick. Everyone else is absent until they accept. A person who joins with an existing account is the same person the book already uses. A person who does not return remains in the book.

### CAP-3 — Review an earlier season

A signed-in user can review an earlier season they were a member of on standings, history, and results.

Standings, history (**My Picks**), and results each show a year control at the top right, aligned with the page title. It defaults to the current season year, including when this user was not a member that year. Every other option is an earlier year this user was a member of this league, including a year with no picks. Choosing one shows that year's data on that page. Standings includes that year's **biggest loser**. Weekly commentary does not appear on these pages.

### CAP-4 — Change the league name

A league admin or the superuser can change the league's name from league settings.

An edit icon beside the **League name** value on league settings opens a modal. Saving a new unique name stores it, and that name shows everywhere it is used, including the landing title. A blank name or a name another league already has is not saved.

### Rules that bind those capabilities

- Renewal keeps this same league and does not create a second league record.
- Renewal reuses the existing invitation email and accept path. An address that already has an account signs in, or accepts immediately if already signed in as that email, or is told to switch accounts if signed in as someone else, then joins. A new address creates an account. A superuser email cannot accept an invitation.
- Renewal does not drop this league's book. Imported years stay, including people who do not come back. A returning person stays the person those rows already belong to.
- Standings, history, and results may show a past season of this league. That overrides the commentary spec for those three pages. Weekly commentary still does not appear on a member page.

## 4. Named surfaces, journeys, or steps

The spec numbers capabilities **CAP-1** through **CAP-4**. It does not number journey steps.

1. **League landing page** `/leagues/[leagueId]` — off-season banner, accent gold for the active color mode, **Renew league**.
2. **Confirmation** — **Renew league** asks the person who can see it to confirm they intend to renew this league for the new season. **Commit moment:** the existing invitation email sends only after that confirmation, and only once for that ended season.
3. **Existing invitation email** and the existing accept path — sign in; accept immediately if already signed in as that email; told to switch accounts if signed in as someone else, then join; a new address creates an account.
4. **Standings**, **history (My Picks)**, and **results** — year control at the top right, aligned with the page title. Choosing a year shows that year's data. Standings includes that year's **biggest loser**.
5. **League settings** — edit icon beside the **League name** value opens a modal. Saving a new unique name stores it. That name shows everywhere it is used, including the landing title.

## 5. States, errors, empty, permissions, edge cases

**Banner**

- Absent until that season's own final week has been scored. The same rule applies to a production league and a test league.
- Visible on `/leagues/[leagueId]` only to a league admin or the superuser, with **Renew league**.
- Anyone else sees no banner. The success signal: a league admin sees the gold banner on the league page and a member does not.
- After a successful renewal, hidden until the next season's final week has been scored.
- Renew runs only once for that ended season.

**Who is in the next season**

- Every league admin stays a participant with no invite and no acceptance.
- A superuser is not invited, does not appear as a participant, and cannot make a pick.
- Every non-admin member from the ended season is invited, including one who recorded no picks.
- Everyone else is absent until they accept.
- A person who does not return remains in the book. Imported years stay. Renewal does not drop this league's book.
- A returning person with an existing account is the same person the book already uses. A returning person stays the person those rows already belong to.

**Accept path**

- Existing account: signs in.
- Already signed in as that email: accepts immediately.
- Signed in as someone else: told to switch accounts, then joins.
- New address: creates an account.
- A superuser email cannot accept an invitation.

**Year control**

- On standings, history (**My Picks**), and results only.
- Top right, aligned with the page title.
- Defaults to the current season year, including when this user was not a member that year.
- Every other option is an earlier year this user was a member of this league, including a year with no picks.
- Choosing one shows that year's data. Standings includes that year's **biggest loser**.
- Weekly commentary does not appear on these pages, and still does not appear on a member page.

**League name**

- Edit icon beside the **League name** value. A league admin or the superuser can open it.
- A blank name is not saved.
- A name another league already has is not saved.
- A saved unique name shows everywhere it is used, including the landing title.

## 6. Copy, tone, or content rules

Neither file states a tone or voice. Named words and the visual rule they do state:

- Action: **Renew league**.
- Confirmation ask: confirm they intend to renew this league for the new season.
- The person who can start renewal can see that it is the off-season. The banner uses the existing accent gold for the active color mode.
- Settings label: **League name**. The saved name is the landing title and the name everywhere it is used.
- History is also **My Picks**.
- Standings content for the chosen year includes that year's **biggest loser**.
- Accept path, when signed in as someone else: told to switch accounts.
- The invitation is the existing invitation email. No new email copy is specified.
- A blank name or a colliding name is not saved. No error wording is specified.
- Weekly commentary does not appear on standings, history, or results, and still does not appear on a member page. Those pages show that year's data. This overrides the commentary spec for those three pages.

## 7. Explicit non-goals

- A new invitation email or a second signup path.
- Adding non-admin members to the next season automatically.
- A year control on picks, rules, admin, invites, settings, or the landing page.
- Changing how weekly commentary is written.
- Weekly commentary on standings, history, or results.
- A paid or subscription renewal.
- Editing league type or any other settings field from the rename.

Memlog non-goal narrowing, already covered by the non-goal line plus CAP-2: non-admin members are not added automatically; league admins are the exception and stay without an invite. The past-season override is the season's own data, not the commentary note (see section 9).

## 8. Open questions and assumptions

`SPEC.md` has no open questions and no assumptions.

Memlog, after the last supersession: "Assumptions and open questions are empty." "The prior second-admin assumption is withdrawn."

Questions the memlog logged. Each was later decided, and that decision is in `SPEC.md`:

- "Is there a confirmation step before renewal invites go out, and what must the admin confirm?" — **Renew league** asks them to confirm they intend to renew this league for the new season. Invites send only after that confirmation.
- "What event counts as the current season having ended, for a production league and for a test league?" — A season is over when its own final week has been scored. Same rule for a production league and a test league. The banner is absent until then.
- "After a successful renewal, does the banner hide until the next season ends, and can renew run only once for that ended season?" — The banner hides until the next season's final week has been scored. Renew runs only once for that ended season.
- "Does the commissioner who renews stay able to administer the league while the new roster is empty, or do they accept an invite like every other participant?" — Superseded. Final: every league admin stays a participant with no invitation and no acceptance. They do not accept an invite.
- "Who receives the renewal invite: everyone who recorded a pick in the ended season, or every member when the season ended, including someone who never picked?" — Superseded. Final: every non-admin member from the ended season, including one who recorded no picks. League admins and superusers are left off that list.
- "Does a past year appear when the user was a member that year but recorded no picks?" — Yes. A listed past year includes a year with no picks.
- "The commentary spec says member pages stay on the current season and no page shows past-season win/loss or biggest-loser records." CAP-3 shows past seasons on standings, including biggest loser, and on history and results. — Kyle confirmed CAP-3 overrides the commentary spec on those three pages. Weekly commentary still does not appear on those pages.

Assumptions the memlog recorded:

- Kyle accepted both rename assumptions. They are in CAP-4: the edit icon sits beside the **League name** value on league settings; the saved name shows everywhere, including the landing title; rename is available to a league admin or the superuser.
- Withdrawn: "A league admin who did not confirm the renewal is absent until they accept, including when the superuser confirms. The league admin who confirms keeps access. Kyle did not spell out a second admin or a superuser-only confirmation." Superseded by every league admin staying a participant with no invite and no acceptance.

## 9. Decisions in the memlog that are not fully reflected in SPEC.md

Earlier memlog lines said the next season opens with no participants, that every member is invited, and that only the commissioner who confirmed stays while another admin is out until they accept. Those lines were superseded in the memlog. `SPEC.md` matches the latest supersession.

Still in the memlog, and not fully carried into `SPEC.md`:

- Every league admin "run the league, they intend to participate, and they are responsible for sending the invites." `SPEC.md` says every league admin stays a participant with no invite and no acceptance, and that a league admin or the superuser confirms renewal so the invites go out. It does not say they intend to participate, or that they are responsible for sending the invites.
- "A superuser is the configured email environment variable," "has admin access over the league," and "They are a back door." The latest memlog CAP-2 also says the superuser "stays a non-participant admin." A later memlog decision says the kernel records that behavior and not the mechanism. `SPEC.md` records the behavior: not invited, does not appear as a participant, cannot make a pick, a superuser email cannot accept an invitation, and a league admin or the superuser can use the banner, confirm renewal, and rename. It does not name the environment variable, call the superuser a back door, say "non-participant admin," or state admin access past those capabilities.
- "The past-season override is the season's own data, not the commentary note." `SPEC.md` says standings, history, and results may show a past season, choosing a year shows that year's data, standings includes that year's biggest loser, and weekly commentary does not appear on those pages or on a member page. It does not say "commentary note."
- "The commentary spec file was not edited in this update." `SPEC.md` says the commentary spec is overridden here for past-season review on standings, history, and results. It does not say that file was left unedited.
