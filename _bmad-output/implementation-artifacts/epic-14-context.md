# Epic 14 Context: Rename the league

<!-- Generated from planning artifacts. Regenerate with compile-epic-context if planning docs change. -->

## Goal

A league admin or the superuser can change this league's name from settings, so the league shows the name they saved everywhere it is used, including the landing title. A blank name, or a name another league already has, is not saved. A member sees the current name and has no edit control. Rename changes only the name: league type and every other settings field stay as they are.

## Stories

- Story 14.1: Change the league name

## Requirements & Constraints

- A league admin or the superuser can change the league name from league settings. A member sees the name and cannot edit it from settings.
- Saving a new unique name stores it. That name shows everywhere it is used, including the landing title.
- A blank name, including a name that is blank after trimming, is not saved. A name another league already has is not saved. A rejected value stays in the field. The landing title stays unchanged until a save succeeds.
- A trimmed name that is this league's current name does not fail as taken by this same league.
- Rename updates the league name only. It does not edit league type or any other settings field. Permanent delete stays the existing high-friction control.
- Rename is authorized on the server: resolve the session, require a league admin or the superuser, and check the cookie-origin guard already used on league writes. Errors use `{ error: { code, message } }` with 400 for validation, 401 when signed out, 403 when the caller is not allowed, and 409 when the name is taken.
- Secrets stay server-only. Rename adds no client-exposed credential, no new env var, and no stack upgrade. The app already runs; do not scaffold.

## Technical Decisions

- Rename is `PATCH /api/leagues/[leagueId]`. A league admin or the superuser updates `League.name` and no other league column. The server trims the name, rejects a blank name, and rejects a name another league already has. The existing unique constraint is the race lock. Zod parses the body.
- The stored name is the name shown everywhere, including the landing title. Settings reads the name. No other page writes the ledger for this change.
- Rename lives under `src/lib/league/` with the other league helpers. The name patch lives at `src/app/api/leagues/[leagueId]/`. Tests sit next to those helpers. JSON is camelCase. New layout uses MUI `Stack`.
- One dialog is open at a time. The rename dialog does not stack on renew confirm or on permanent delete.
- Installed stack stays as pinned: Next.js 16.2.2, React 19.2.4, MUI 7.3.11, Prisma 7.8.0, Auth.js 5.0.0-beta.30, Zod 4.3.6. Do not upgrade it.

## UX & Interaction Patterns

- On Settings, **League name** is the label. An icon button sits beside the value, 44px target, accessible name "Edit league name". A league admin or the superuser can open it. A member sees the name and no edit icon.
- The editor is one dialog on the elevated surface (`#2A2A2A`), 16px radius, same surface as renew confirm. The field label sits above the input. The current name is in the field when it opens. Save is the existing emerald primary button (`#2ECC71` with white label). Do not recolor it, even though that pair does not clear 4.5:1. Inline error text uses `#EF5350`.
- Escape closes without saving and returns focus to the icon. Enter in the field saves when the name is non-empty and unique. Focus moves into the dialog when it opens. Focus is a 2px emerald outline with a 2px offset. Full keyboard access. Touch targets are at least 44px.
- Blank: "Enter a league name." Taken: "Another league already has this name." The on-screen role is **league admin**. "Commissioner" is not a second label.
- Cold load of Settings shows a skeleton in the shape of the title and the first block.
- Below 768px Settings is in the More menu and dialogs are full-screen. From 768px up dialogs are centered. Same actions on phone and desktop. Pull-to-refresh and swipe-between-tabs are not the path to rename.
- Do not restyle the product. Inherit the MUI theme and the UX specification. Inter only. `{typography.label}` for **League name**. `{rounded.lg}` on the dialog and inputs. WCAG 2.1 Level A. Permanent dark mode stays the product default. Light mode does not change the name editor.

## Cross-Story Dependencies

- This epic is one story. Rename is independent of year review.
- Epic 12's renew confirm and Epic 14's name editor share the one-dialog-at-a-time rule and must not stack on each other or on permanent delete.
- Epic 13 leaves Settings with no year control. A returning member who has not accepted the new season cannot open Settings, so they cannot rename. After they accept, normal member Settings applies: name visible, no edit icon.
- Permanent delete already lives on Settings and stays unchanged.
