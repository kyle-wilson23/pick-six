---
id: SPEC-league-renewal
companions: []
sources: []
---

> **Canonical contract.** This SPEC and the files in `companions:` are the complete, preservation-validated contract for what to build, test, and validate. Source documents listed in frontmatter are for traceability — consult them only if you need narrative rationale or prose color this contract intentionally omits.

# League renewal

## Why

A finished season cannot be opened into the next one, and players cannot review an earlier year on standings, history, or results. The commissioner needs to invite last season's members into the next season, keep administering it while they are away, and keep the book weekly commentary already uses. The league name needs to be editable. The commentary spec left renewal for later, required the imported years to survive it, and is overridden here for past-season review on standings, history, and results.

## Capabilities

- **CAP-1**
  - **intent:** After the current season's final week has been scored, a league admin or the superuser can see that it is the off-season and start a renewal from the league landing page.
  - **success:** The banner is absent until that season's own final week has been scored, for a production league and for a test league. Once it has, only a league admin or the superuser sees it on `/leagues/[leagueId]`. It uses the existing accent gold for the active color mode and has a Renew league action. Anyone else sees no banner. After a successful renewal, the banner stays hidden until the next season's final week has been scored.

- **CAP-2**
  - **intent:** A league admin or the superuser can confirm a renewal for the new season so every non-admin member from the ended season receives the existing invitation email.
  - **success:** Renew league asks them to confirm they intend to renew this league for the new season. The existing invitation email sends only after that confirmation, and only once for that ended season. Every non-admin member from the ended season is invited, including one who recorded no picks. Every league admin stays a participant with no invite and no acceptance. A superuser is not invited, does not appear as a participant, and cannot make a pick. Everyone else is absent until they accept. A person who joins with an existing account is the same person the book already uses. A person who does not return remains in the book.

- **CAP-3**
  - **intent:** A signed-in user can review an earlier season they were a member of on standings, history, and results.
  - **success:** Standings, history (My Picks), and results each show a year control at the top right, aligned with the page title. It defaults to the current season year, including when this user was not a member that year. Every other option is an earlier year this user was a member of this league, including a year with no picks. Choosing one shows that year's data on that page. Standings includes that year's biggest loser. Weekly commentary does not appear on these pages.

- **CAP-4**
  - **intent:** A league admin or the superuser can change the league's name from league settings.
  - **success:** An edit icon beside the League name value on league settings opens a modal. Saving a new unique name stores it, and that name shows everywhere it is used, including the landing title. A blank name or a name another league already has is not saved.

## Constraints

- Renewal keeps this same league and does not create a second league record.
- Renewal reuses the existing invitation email and accept path. An address that already has an account signs in, or accepts immediately if already signed in as that email, or is told to switch accounts if signed in as someone else, then joins. A new address creates an account. A superuser email cannot accept an invitation.
- Renewal does not drop this league's book. Imported years stay, including people who do not come back. A returning person stays the person those rows already belong to.
- Standings, history, and results may show a past season of this league. That overrides the commentary spec for those three pages. Weekly commentary still does not appear on a member page.

## Non-goals

- A new invitation email or a second signup path.
- Adding non-admin members to the next season automatically.
- A year control on picks, rules, admin, invites, settings, or the landing page.
- Changing how weekly commentary is written.
- Weekly commentary on standings, history, or results.
- A paid or subscription renewal.
- Editing league type or any other settings field from the rename.

## Success signal

After a season's final week is scored, a league admin sees the gold banner on the league page and a member does not. They confirm renewal for the new season, and the existing invite goes once to every non-admin member from that season. League admins stay participants without an invite. Superusers are not invited. Nobody else is in the next season until they accept, and a returning person is still the person in the book. The banner stays hidden until that next season's final week is scored. On standings, history, and results, an earlier year this user was a member of is selectable at the top right and shows that year. A league admin or the superuser saves a new unique league name from the edit icon beside the League name on settings, and the league shows it.
