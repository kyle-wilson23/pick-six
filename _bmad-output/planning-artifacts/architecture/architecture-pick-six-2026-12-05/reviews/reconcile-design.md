# Design reconcile — league renewal

Compared visual identity in `_bmad-output/planning-artifacts/ux-designs/ux-pick-six-2026-12-05/DESIGN.md` to `ARCHITECTURE-SPINE.md`. The spine was not edited.

DESIGN.md records inherited tokens and the renewal deltas: colors, type, spacing, radius, and the look of four pieces. A gap counts only when a design constraint forces a structural choice the spine contradicts, or leaves open so two epics could build incompatible structure. Examples of that bar: a second component library, a new color system, or a surface that implies a different data owner. Tokens, copy, and layout the spine correctly defers are not gaps.

**Verdict: pass.** No structural gaps.

## Real gaps

None.

The spine's UI convention says the banner, confirm, year control, and name editor follow `DESIGN.md`, and that this spine does not restate tokens. Deferred names visual tokens, copy, and layout as living in `DESIGN.md` and `EXPERIENCE.md`. That deferral matches this file. DESIGN.md does not introduce a second library, a new brand color, or a surface whose data owner differs from the spine.

## Checked and not counted

- **One component library.** DESIGN.md says Material-UI is the library and that unlisted controls inherit the MUI theme and the UX specification. The spine stacks MUI 7.3.9 as already installed, uses MUI `Stack` for new layout, and does not add another kit. No second library to bind.
- **No new color system.** Permanent dark mode stays the default. Emerald stays the primary action. Gold stays the existing accent, used on the off-season banner and its button, including the light-mode gold pair when light mode is on. The do/don't table forbids a new brand color and forbids turning every primary button gold. Those are token applications. The spine points at `DESIGN.md` instead of copying hex, opacity, or mode pairs.
- **Banner data owner.** The banner is specified as a gold tinted card on the league landing page, under the title row and under the test-league banner when that banner is present, above the roster. Placement, gold-versus-info, and "gold is never the only signal" are visual. The spine already seats that surface: landing reads the one season-over function (AD-5, CAP-1). Test and production share that function; DESIGN.md keeping the rehearsal banner on `info` does not create a second season clock.
- **Confirm data owner.** `renew-confirm` is one dialog on the elevated surface, emerald primary, text **Cancel**, no dialog stacked on it. Dialog versus page, scrim, and button color follow `DESIGN.md`. The write is still the renew command: `POST /api/leagues/[leagueId]/renewal`, one transaction, then the existing invitation send (AD-6). The dialog does not imply a new route, a batch invite, or a second mail provider (AD-11).
- **Year control data owner.** The control is a select on the title row: paper fill, overlay border, control height, end-aligned, wrapping under the title on a narrow row. Which widget and how it aligns are layout. The spine already binds the read: standings, history, and results each take `seasonYear` from their own query string; a missing or unlisted year is the current season; a season year reads picks; a year with no `Season` reads `BookRow` (AD-8). The control is not added to the landing page or the other listed pages. DESIGN.md's "title row" is the slot on the pages that have the control. It does not name a new store or put the select on a page the spine closed.
- **Name editor data owner.** The editor is an icon button beside the **League name** label, opening one dialog on the same elevated surface as confirm, with an inline error in the error color. Shared surface is visual, not a shared mutation. The spine keeps rename as its own command: settings, `PATCH /api/leagues/[leagueId]`, `League.name` only (AD-10, CAP-4). The landing title shows the stored name; it is not a second editor. Blank and duplicate failures stay the server rules (400 / 409), which the inline error displays.
- **One landing primary while the banner is up.** DESIGN.md says the banner's **Renew league** button is the one primary action on the landing page, and not to put a second primary beside it. That is composition of the landing, which the spine defers with the rest of the layout. It does not open a second command. Renew remains the only landing write of the ledger.
- **Same actions at both widths.** Mobile is below 768px and desktop is 768px and up; both get the same actions. The spine has one renew route and one rename patch, with no mobile-only store or provider. Breakpoint, content max, 4px grid, and 44px targets stay tokens.
- **Type and shape.** Inter only, the existing ramp, tabular figures, and `{rounded.lg}` on the new surfaces. The spine does not restate them and does not open a second type or radius system.
