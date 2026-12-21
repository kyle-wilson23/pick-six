---
status: blocked
---

# BMad Build Auto Result

Status: blocked
Blocking condition: intent gap

Story 14.1 (Change the league name) was not planned or implemented. Planning found two readings of who can open Settings, and those readings produce different screens.

## Unanswered questions

1. Should an accepted non-admin member be able to open League settings, see **League name**, and see no edit icon?
2. If yes, which other Settings fields does that member see? The current Settings page is an admin surface: league type, NFL odds, first competition week, league id, and permanent delete.
3. If no, should Story 14.1 keep Settings closed to members (`notFound()`, no Settings tab), with members seeing the league name only on existing member surfaces such as the landing title?

## Evidence

- Story 14.1 AC: "Given a member opens Settings / When the page shows **League name** / Then the name is visible and there is no edit icon."
- FR8 and UX-DR6: a member sees the name and cannot edit it from settings.
- UX `EXPERIENCE.md` information architecture: "League settings | Settings, for a league admin or the superuser".
- UX `EXPERIENCE.md` state table also has "Settings, member | League settings | No edit icon. **League name** is shown and cannot be edited from here."
- PRD FR5: "League admins can access league settings and configuration details."
- Shipped product: `src/app/(app)/leagues/[leagueId]/settings/page.tsx` calls `notFound()` unless `access.isAdmin` and current-season access. `getLeagueNavTabs` adds the Settings tab only for admins. `past-only-closed-pages.test.tsx` expects Settings to 404 for a past-only admin.
- Epic 13 left Settings with no year control. Story 13.4 keeps Settings closed to a returning member who has not accepted. After accept, the normal member view still has no Settings tab.

Opening Settings to members would change access and require a member Settings layout. Keeping Settings admin-only would fail the story AC as written. Nothing in the story selects between those outcomes.
