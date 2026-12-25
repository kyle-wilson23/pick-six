---
title: 'Change the league name'
type: 'feature'
created: '2026-12-21'
status: 'done'
baseline_revision: '09d336033c94cd794e645e45d9276b5067596de3'
review_loop_iteration: 0
followup_review_recommended: true
context:
  - '{project-root}/_bmad-output/implementation-artifacts/epic-14-context.md'
warnings: ['oversized']
deferred: []
---

<intent-contract>

## Intent

**Problem:** League settings shows the name as read-only text. A league admin or the superuser cannot rename the league, so a blank or taken name is never checked and the landing title cannot change.

**Approach:** Keep Settings admin-only. Add an edit icon and one name dialog for a league admin or the superuser. `PATCH /api/leagues/[leagueId]` trims and stores `League.name` only. Members never see the edit controls; they keep seeing the stored name on existing member surfaces.

## Boundaries & Constraints

**Always:**
- Settings stays closed unless the caller is a league admin or the superuser with current-season access. An accepted member, and a returning member who has not accepted, still get `notFound()`. Do not add a Settings tab for members.
- Only a league admin or the superuser sees "Edit league name" and the name dialog. The icon sits beside **League name**, accessible name "Edit league name", target at least 44px. Other settings fields, including league type, stay as they are. Permanent delete stays the existing control.
- The dialog is the only dialog open and does not stack on permanent delete. Renew confirm lives on the landing page and must not stack with this dialog either. The field opens with the current name. Focus moves into the dialog. Save is the existing emerald primary button and is not recolored. Escape closes without saving and returns focus to the icon. Enter in the field saves when the name is valid.
- Below 768px the dialog is full-screen. From 768px up it is centered. New layout uses MUI `Stack`. Inherit the theme. Inline errors use `#EF5350`. Blank: "Enter a league name." Taken: "Another league already has this name." A rejected value stays in the field. The landing title stays unchanged until a save succeeds.
- `PATCH /api/leagues/[leagueId]` parses JSON with Zod, applies `assertCookieSessionMutationOrigin`, resolves the session, and requires `requireLeagueAdminAccess`. The server trims the name, rejects a blank name, updates `League.name` only, and uses the existing unique constraint as the race lock. A trimmed name that is this league's current name succeeds. Errors use `{ error: { code, message } }`: 400 validation, 401 signed out, 403 not allowed, 409 taken. Reuse `LEAGUE_NAME_MAX_LENGTH` (100) from create.
- After a successful save, the stored name shows everywhere it is already used, including the landing title and nav. Settings cold load shows a skeleton in the shape of the title and the first block.
- Tests sit next to the new helper, the PATCH route, and the Settings UI. No new env var, route table, or stack upgrade.

**Never:**
- Do not open Settings to members or show them the edit icon or dialog.
- Do not edit league type or any other league column. Do not restyle the product or recolor Save.
- Do not add a year control on Settings. Do not change permanent delete, renew, or commentary writes.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Admin rename | Admin or superuser saves a new unique name, including Enter | 200; `League.name` is the trimmed value; dialog closes; landing title and nav show it | No error expected |
| Same name | Trimmed name equals this league's current name | 200; not treated as taken by this league | No error expected |
| Blank | Empty or whitespace-only name | 400; field keeps the typed value; "Enter a league name."; landing title unchanged | `VALIDATION_ERROR` |
| Taken | Another league already has that name, including a race | 409; field keeps the typed value; "Another league already has this name." | Unique constraint `P2002` on `name` |
| Member or signed out | Member PATCH, or no session | 403 or 401; name unchanged | Origin guard still applies |
| Member Settings | Accepted member opens `/settings` | `notFound()`; no edit icon | Existing not-found |

</intent-contract>

## Code Map

- `src/app/(app)/leagues/[leagueId]/settings/page.tsx` — admin gate (~53–56); **League name** is read-only `dt`/`dd` (~86–91). Keep the gate. Mount the name row + editor. Leave type, odds, first week, and delete as they are.
- `src/app/(app)/leagues/[leagueId]/settings/delete-league-dialog.tsx` — existing delete dialog. Rename must not stack on it. Do not restyle delete.
- `src/components/league/RenewLeagueBanner.tsx` — dialog pattern: `fullScreen={useMediaQuery(theme.breakpoints.down("md"))}`, focus return to the opener, emerald confirm. Reuse that dialog behavior, not the gold banner button.
- `src/app/api/leagues/[leagueId]/route.ts` — `DELETE` only. Add `PATCH` here. Keep DELETE unchanged.
- `src/app/api/leagues/[leagueId]/commentary/route.ts` — PATCH order: JSON, Zod, origin, `auth()`, `requireLeagueAdminAccess`. Follow that order. Success JSON can return `{ name }`.
- `src/app/api/leagues/[leagueId]/commentary/route.test.ts` — route-test template: 400 before auth, missing origin 403, 401, member 403, superuser allowed.
- `src/lib/league/patch-commentary-enabled-body.ts` — `.strict()` Zod body pattern. New `patch-league-name-body.ts` should trim, reject blank with "Enter a league name.", and max `LEAGUE_NAME_MAX_LENGTH`.
- `src/lib/league/create-league-body.ts` — `LEAGUE_NAME_MAX_LENGTH = 100`. Reuse; do not invent a second max.
- `src/app/api/leagues/route.ts` — `isUniqueNameViolation` (~62–71) maps `P2002` on `name` to 409 `DUPLICATE_LEAGUE_NAME`. Reuse that check. PATCH message is "Another league already has this name."
- `src/lib/league/require-league-admin.ts` — `requireLeagueAdminAccess` (~26–34) is admin or superuser plus current-season access. Members fail closed.
- `src/lib/cookie-session-mutation-csrf.ts` — `assertCookieSessionMutationOrigin`.
- `prisma/schema.prisma` — `League.name` is `@unique` (~61). Case-sensitive. Update this column only.
- `src/app/(app)/leagues/[leagueId]/page.tsx` — landing `h1` is `{league.name}` (~75, and the accepted-member title below). No write here.
- `src/app/(app)/leagues/[leagueId]/layout.tsx` — nav `leagueName: access.league.name` (~33). Refresh after save so this updates.
- `src/app/(app)/leagues/[leagueId]/settings/first-competition-week-settings.tsx` — client PATCH + `router.refresh()` pattern.
- `src/app/(app)/leagues/[leagueId]/loading.tsx` and `standings/loading.tsx` — skeleton pattern. Add `settings/loading.tsx`. There is none today.
- `src/app/(app)/leagues/[leagueId]/past-only-closed-pages.test.tsx` — Settings opens for accepted admin (~201–207) and 404s past-only admin (~161–166). Keep those. Add accepted-member 404. After the editor mounts, admin render should show "Edit league name".
- `src/lib/league/league-nav-tabs.ts` — Settings tab is admin-only (~72–79). Do not add it for members.
- Read-only: `src/lib/league/get-league-access.ts`, theme files, DELETE handler, commentary columns.

## Tasks & Acceptance

**Execution:**
- `src/lib/league/patch-league-name-body.ts` -- add strict Zod `{ name }` with trim, blank, and max-length -- one parse for the PATCH body
- `src/lib/league/patch-league-name-body.test.ts` -- trim, blank, max length, extra keys -- helper contract
- `src/app/api/leagues/[leagueId]/route.ts` -- add PATCH that updates `League.name` only -- rename write
- `src/app/api/leagues/[leagueId]/route.test.ts` -- I/O matrix: success, same name, blank, 409/`P2002`, 401, member 403, origin 403, superuser -- route contract
- `src/app/(app)/leagues/[leagueId]/settings/league-name-settings.tsx` -- client name row, edit icon, dialog, PATCH, errors, Escape/Enter/focus -- admin editor
- `src/app/(app)/leagues/[leagueId]/settings/league-name-settings.test.tsx` -- open/close, Enter save, blank/taken copy, no stack with delete -- Settings surface
- `src/app/(app)/leagues/[leagueId]/settings/page.tsx` -- replace read-only name with the editor; keep admin gate -- Settings page
- `src/app/(app)/leagues/[leagueId]/settings/loading.tsx` -- title plus first-block skeleton -- cold load
- `src/app/(app)/leagues/[leagueId]/past-only-closed-pages.test.tsx` -- accepted member still 404s Settings; accepted admin still opens it -- access stays admin-only

**Acceptance Criteria:**
- Given a league admin or the superuser opens Settings, when the page shows **League name**, then an edit icon sits beside the value with accessible name "Edit league name" and a target of at least 44px, other settings fields including league type are unchanged, and permanent delete stays the existing control.
- Given an accepted member, when they open Settings, then the page `notFound()`s and they never see the edit icon or name dialog. They still see the league name on the landing title and nav.
- Given the admin activates "Edit league name", when the dialog opens, then it is the only dialog open, the current name is in the field, focus moves into the dialog, and Save is the existing emerald button.
- Given they press Escape, when the dialog closes, then nothing is saved and focus returns to the edit icon.
- Given they enter a new unique name and save, including with Enter, when PATCH commits, then the server trims the name, Zod parsed the body, `League.name` only is updated, the dialog closes, and the landing title and other name surfaces show the stored name.
- Given the name is blank or blank after trimming, when they save, then the response is 400, the field keeps what they typed, the inline error is "Enter a league name.", and the landing title is unchanged.
- Given another league already has that name, when they save, then the response is 409, the field keeps what they typed, the inline error is "Another league already has this name.", and the unique constraint rejects a race.
- Given the trimmed name is this league's current name, when they save, then it does not fail as taken by this same league.
- Given the caller is signed out, or is not a league admin or the superuser, when they patch the name, then the response is 401 or 403, the cookie-origin guard applies, and errors use `{ error: { code, message } }`.
- Given Settings is still loading, when the page first paints, then a skeleton matches the title and the first block.

## Spec Change Log

## Review Triage Log

### 2026-12-21 — Review pass
- verdicts: 29 findings — high 3, medium 5, low 17, false 4, maybe-false 0
- findings:
  - `[low]` `[patch]` Settings intro still says the page is a read-only summary — patched `settings/page.tsx` so the intro says the league name can be changed
  - `[low]` `[patch]` Settings loading skeleton used a 160px hub block instead of the League name first block — patched `settings/loading.tsx` to title plus name-row skeletons
  - `[low]` `[reject]` Blank dialog save does not call PATCH — the dialog already keeps the typed value and shows "Enter a league name."; route tests still cover the 400
  - `[medium]` `[patch]` Dialog field used a floating MUI label instead of a label above the input — patched `league-name-settings.tsx` to a visible label above the field
  - `[low]` `[patch]` Returning-member Settings 404 was untested — added that case in `past-only-closed-pages.test.tsx`
  - `[low]` `[reject]` PATCH tests skip max length, extra keys, and missing name — those cases are covered by `patch-league-name-body.test.ts`; not an everyday user miss
  - `[low]` `[reject]` Editor tests skip Cancel, pending disable, and the 100-character cap — everyday rename, blank, taken, Escape, and Enter paths are already covered
  - `[low]` `[patch]` Route header still described success as DELETE 204 only — patched the header to document PATCH 200 `{ name }`
  - `[low]` `[reject]` Halt result file still says the story was not implemented — leftover from the earlier intent-gap halt, not a product defect
  - `[high]` `[patch]` `isUniqueNameViolation` was copied from create and only reads `meta.target` — grouped with the live P2002 miss; patched to read driver-adapter constraint fields
  - `[low]` `[reject]` Delete dialog can briefly show the old name until refresh — `router.refresh()` updates the server prop; the stale window is short
  - `[false]` `[reject]` Editor fetch omits `credentials: "include"` — same-origin fetch already sends cookies; first-competition-week PATCH also omits it
  - `[low]` `[patch]` DialogActions sat inside DialogContent — patched to a dialog sibling like renew/delete
  - `[low]` `[reject]` League name label uses `subtitle2` rather than a named typography token — Settings already used `subtitle2` for that label
  - `[high]` `[patch]` Live Prisma P2002 has no `meta.target`, so a taken name returned 500 — confirmed on this database; patched `isUniqueNameViolation` and added a live-shape 409 test
  - `[false]` `[reject]` P2002 fails `instanceof PrismaClientKnownRequestError` — a live duplicate-name error from this Prisma client is `PrismaClientKnownRequestError`
  - `[low]` `[reject]` Concurrent league delete during rename returns 500 — rare race; not required by the rename contract
  - `[low]` `[reject]` Blank save never yields the claimed 400 on the dialog path — same as the earlier blank-save finding; UI copy is correct
  - `[high]` `[patch]` Taken-name claim: live P2002 lacks `meta.target` so the route returns 500 — same root cause as the live P2002 finding; patched
  - `[low]` `[reject]` Blank-after-trim claim that the dialog never returns 400 — same as the earlier blank-save finding
  - `[medium]` `[patch]` Past-only admin PATCH 403 was untested — added a route test that clears current-season participation and expects 403 with no write
  - `[medium]` `[patch]` Settings cold-load skeleton was untested — added `settings/loading.test.tsx`
  - `[medium]` `[patch]` Accepted-admin Settings render did not assert the stored league name — page test now expects "Sunday League"
  - `[low]` `[patch]` Settings intro still said read-only after rename shipped — same copy fix as the first finding
  - `[false]` `[reject]` Member name visibility is untested on landing/nav — those surfaces already render `league.name`; this story did not change them
  - `[low]` `[reject]` Save tests do not render the landing title — success calls `router.refresh()`, and landing/nav already read the stored name
  - `[medium]` `[patch]` Settings skeleton AC was untested — same loading-test patch as the verification-gap finding
  - `[false]` `[reject]` Renew confirm is not in the Settings dialog test tree — renew confirm lives on the landing page, so it cannot stack with this Settings dialog
  - `[low]` `[reject]` Settings page test uses an accepted admin, not a superuser render — superuser PATCH is tested, and Settings opens for `isAdmin`, which includes the superuser

## Design Notes

Settings stays the existing admin page. The member AC from the epic is satisfied by keeping members off Settings and off the edit controls; they already see the stored name on landing and nav.

PATCH uniqueness: do not pre-check with `findFirst`. Catch `P2002` on `name` the same way create does. Updating a row to its current name does not trip the unique index.

```ts
await prisma.league.update({
  where: { id: leagueId },
  data: { name: parsed.data.name },
  select: { name: true },
});
```

## Verification

**Commands:**
- `npm test` -- expected: all tests pass, including the new helper, PATCH, Settings editor, and member Settings 404 cases

**Manual checks (if no CLI):**
- As admin, rename from Settings, confirm landing title and nav update. Blank and taken names stay in the dialog with the specified errors. Escape restores focus. A member still cannot open Settings.

## Auto Run Result

Summary: A league admin or the superuser can rename a league from Settings. `PATCH /api/leagues/[leagueId]` trims the name, updates `League.name` only, and refuses a blank or taken name. Settings stays admin-only. Members still see the stored name on existing member surfaces and never see the edit controls.

Files changed:
- `src/lib/league/patch-league-name-body.ts` — Zod body for the rename PATCH
- `src/lib/league/patch-league-name-body.test.ts` — trim, blank, max length, extra keys
- `src/app/api/leagues/[leagueId]/route.ts` — PATCH rename; live P2002 maps to 409
- `src/app/api/leagues/[leagueId]/route.test.ts` — rename route contract, including live-shape P2002 and past-only admin 403
- `src/app/(app)/leagues/[leagueId]/settings/league-name-settings.tsx` — admin name row, edit icon, and dialog
- `src/app/(app)/leagues/[leagueId]/settings/league-name-settings.test.tsx` — dialog open/save/error/Escape coverage
- `src/app/(app)/leagues/[leagueId]/settings/page.tsx` — mounts the editor; intro copy no longer says the name is read-only
- `src/app/(app)/leagues/[leagueId]/settings/loading.tsx` — Settings cold-load skeleton
- `src/app/(app)/leagues/[leagueId]/settings/loading.test.tsx` — skeleton render check
- `src/app/(app)/leagues/[leagueId]/past-only-closed-pages.test.tsx` — admin sees the stored name and edit control; members still 404
- `_bmad-output/implementation-artifacts/spec-14-1-change-the-league-name.md` — story spec
- `_bmad-output/implementation-artifacts/bmad-build-auto-result-14-1-2026-12-21-1030.md` — earlier intent-gap halt record

Review findings breakdown:
- Patches applied: live P2002 409 mapping; Settings intro copy; label above the input; DialogActions placement; loading skeleton shape; loading test; stored-name page assertion; returning-member Settings 404; past-only admin PATCH 403; live-shape P2002 test; route header
- Deferred: none
- Rejected: blank dialog save skipping PATCH (UI copy is correct); extra helper/route cases already covered by the Zod tests; Cancel/pending/max-length editor gaps; halt result file; brief delete-dialog stale name; `subtitle2` label; concurrent delete 500; landing/nav not retested; superuser Settings page render
- False: missing `credentials: "include"`; P2002 `instanceof` failure; member landing/nav name visibility; renew-confirm stacking

Follow-up review recommendation: true. Patched counts: high 1 entry, medium 4 entries, low 5 entries. Unverified risk: the live driver-adapter P2002 shape is covered by a unit fixture, but a signed-in taken-name save was not exercised against the running app.

Verification:
- `npm test`: 202 files, 1419 tests passed
- Browser login as the documented seed user failed because that account is not in the connected database, so the live Settings rename flow was not clicked through

Residual risks:
- Taken-name 409 depends on the driver-adapter error shape remaining stable
- After save, landing title and nav update through `router.refresh()` rather than a dedicated client store
