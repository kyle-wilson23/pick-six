---
name: pick-six
status: final
sources:
  - _bmad-output/specs/spec-league-renewal/SPEC.md
  - _bmad-output/planning-artifacts/prd.md
  - _bmad-output/planning-artifacts/ux-design-directions.html
  - _bmad-output/planning-artifacts/ux-design-specification.md
  - _bmad-output/planning-artifacts/architecture.md
updated: 2026-12-05
---

# Pick Six — League renewal

`DESIGN.md` is the visual identity. This spine is how renewal behaves. Spines win on conflict with any mock.

## Foundation

Responsive web, Next.js and React, Material-UI. Permanent dark mode is the default. When light mode is on, **renew-banner** uses the light-mode gold in `DESIGN.md`. Phone and desktop carry the same actions. Below 768px the league tabs sit on the bottom bar, with Rules, Admin, Invites, and Settings in the More menu. From 768px up the tabs are on top. `DESIGN.md` names the renewal deltas. The rest of the product inherits the UX specification.

This work is the PRD's later **Renew League for New Season**. The behavior is the league-renewal spec, capabilities **CAP-1** through **CAP-4**. Renewal keeps this same league. It replaces the earlier plan of creating a new league and copying the roster by hand.

**League admin** and **commissioner** are the same role. The interface says **league admin**. "Commissioner" is not a second on-screen label. **Superuser** is a separate role: same banner, confirm, and rename as a league admin; not invited; not on the roster; cannot pick; a superuser email cannot accept an invitation.

A private sports app. Prizes stay outside the product. Not regulated.

Renewal reuses the existing invitation email and the existing accept path. A new address creates an account. An address that already has an account signs in. Someone already signed in as that email accepts immediately. Someone signed in as a different person is told to switch accounts, then joins. A person who joins with an existing account stays the person the book already uses. A person who does not return remains in the book. Imported years stay.

## Information Architecture

| Surface | Reached from | Purpose |
|---|---|---|
| League landing `/leagues/[leagueId]` | League list, or the league name | Title is the league name. **CAP-1** off-season banner for a league admin or the superuser. See `mockups/key-renew-banner.html` and `mockups/key-league-landing.html`. |
| renew-confirm | **Renew league** on the banner | **CAP-2.** Confirm this league renews for the new season. Invites send only after this. See `mockups/key-renew-confirm.html`. |
| Invitation email and accept path | The existing invitation | Non-admin members from the ended season join. Unchanged path. |
| Standings | Standings tab | **CAP-3.** Year control. That year's standings, including **biggest loser**. See `mockups/key-standings.html`. |
| History (My Picks) | History tab | **CAP-3.** Year control. That year's picks. The page title is **My Picks**. |
| Results | Results tab | **CAP-3.** Year control. That year's results. |
| League settings | Settings, for a league admin or the superuser | **CAP-4.** **League name**, with an edit icon that opens **league-name-editor**. See `mockups/key-league-settings.html`. |

The year control is absent from Picks, Rules, Admin, Invites, Settings, and the league landing page. Weekly commentary stays off Standings, History, and Results. Rename does not edit league type or any other settings field. Permanent delete stays the existing high-friction control on Settings.

One dialog at a time. **renew-confirm** and **league-name-editor** never stack.

## Voice and Tone

Microcopy. Brand voice lives in `DESIGN.md`. Clarity over cleverness. The sentence says what happened and what to do next. The role on screen is **league admin**.

| Do | Don't |
|---|---|
| **Renew league** | "Start next season!" |
| Banner label **Off-season** | A gold banner with no words |
| "This season is over. Renew this league for the new season." | "Let's run it back." |
| Confirm body: "Renew this league for the new season. Every non-admin member from the ended season gets the existing invitation, once." | A new invitation template |
| Dismiss: **Cancel** | Sending invites on dismiss |
| **League name** | Editing league type from this dialog |
| Blank: "Enter a league name." | Saving an empty name |
| Taken: "Another league already has this name." | Saving a duplicate |
| After a failed confirm: "The league was not renewed. Try again." | A success toast in place of the banner leaving |
| Told to switch accounts, on the existing accept path | A second signup path |

## Component Patterns

Behavioral rules. Visual specs live in `DESIGN.md` under the same names.

| Component | Use | Behavioral rules |
|---|---|---|
| renew-banner | League landing, **CAP-1** | Shown only after that season's own final week is scored, for a production league and for a test league. Visible only to a league admin or the superuser. **Renew league** opens **renew-confirm**. That button is the banner gold in `DESIGN.md` (`{colors.accent-gold}` in dark mode, `{colors.accent-gold-light-mode}` in light mode), not `{colors.primary}`. Hidden again after a successful renewal until the next season's final week is scored. A member sees no banner. The test-league banner, when present, stays and stays distinct. |
| renew-confirm | From the banner, **CAP-2** | Asks them to confirm they intend to renew this league for the new season. The existing invitation sends only after the primary action, and only once for that ended season. **Cancel** sends nothing. Every non-admin member from the ended season is invited, including one who recorded no picks. Every league admin stays a participant with no invite and no acceptance. The superuser is not invited. |
| year-control | Standings, History (My Picks), Results, **CAP-3** | Top right, aligned with the page title. Defaults to the current season year, including when this person was not a member that year, except a returning member who has not accepted the new season, who defaults to their most recent year and never sees the new year. Every other option is an earlier year this person was a member of this league, including a year with no picks. Choosing a year shows that year's data on that page. Standings includes that year's **biggest loser**. |
| league-name-editor | League settings, **CAP-4** | Edit icon beside the **League name** value. A league admin or the superuser can open it. Save stores a new unique name. That name shows everywhere it is used, including the landing title. A blank name or a name another league already has is not saved. The field keeps what they typed. |

## State Patterns

| State | Surface | Treatment |
|---|---|---|
| Season still in progress | League landing | No **renew-banner**. The final week of that season has not been scored. |
| Off-season, league admin or superuser | League landing | **renew-banner** with **Renew league**. |
| Off-season, member | League landing | No banner. The landing title and roster render as usual. |
| Renewed | League landing | Banner stays hidden until the next season's final week is scored. League admins remain in the league and can administer it while others are absent. |
| Cold load | League landing, Standings, History, Results, Settings | Skeleton in the shape of the title and the first block. The banner and the year control appear only once their data is known. |
| Focus | renew-banner, renew-confirm, year-control, league-name-editor | 2px `{colors.primary}` outline. A dialog takes focus when it opens and returns focus to the control that opened it. |
| Confirm open | renew-confirm | Primary action disabled while the request is in flight. **Cancel** stays available until the request succeeds. |
| Confirm failed | renew-confirm | Dialog stays open. "The league was not renewed. Try again." The season is still the ended one. They can confirm again. A completed renewal does not send the invitation a second time. |
| Confirm dismissed | League landing | Banner remains. No email is sent. |
| Accept, existing account | Invitation accept path | Signs in, or accepts immediately if already signed in as that email. Lands in the new season of this league as the same person. |
| Accept, wrong account | Invitation accept path | Told to switch accounts, then joins. |
| Accept, new address | Invitation accept path | Creates an account, then joins. No second signup path. |
| Accept, superuser email | Invitation accept path | Cannot accept an invitation. |
| Current year | Standings, History, Results | Year control shows the current season year. Weekly commentary is absent. |
| Earlier membership year | Those three pages | That year's data replaces the current year's data on that page only. The other two pages keep their own selection. The choice is kept on that page for the visit and is not written into the other pages. |
| Member that year, no picks | History | The year is listed. The page uses its existing empty history state. |
| No results yet for that year | Results | The year is listed. The page uses its existing empty results state. |
| No data yet for that year | Standings | The year is listed. The page uses its existing empty standings state. |
| Not a member of a past year | year-control | That year is not an option. |
| Settings, league admin or superuser | League settings | **League name** value plus the edit icon. Other fields stay as they are. |
| Settings, member | League settings | No edit icon. **League name** is shown and cannot be edited from here. |
| Name blank or taken | league-name-editor | Not saved. The field keeps what they typed. Blank: "Enter a league name." Taken: "Another league already has this name." Landing title unchanged. |
| Name saved | League landing and everywhere the name is used | The new name is the landing title. |
| Forbidden | Any league surface | Same as today: a person who is not in the league does not get the league. |
| Test league | League landing | The rehearsal banner stays. **renew-banner** uses the same scored-week rule as a production league. |

## Interaction Primitives

Touch and keyboard are both first-class. Hover has a touch equivalent.

- **Renew league** is a button. Enter activates it when it has focus.
- **renew-confirm** traps focus. Escape and **Cancel** close it and return focus to **Renew league**.
- **year-control** opens with Enter, Space, or a tap. Arrow keys move through years. Escape closes the list without changing the year.
- **league-name-editor** opens from the icon button. Escape closes it without saving and returns focus to the icon. Enter in the field saves when the name is non-empty and unique.
- While **renew-banner** is on the landing page, its **Renew league** button is the one primary action on that view. Hub shortcuts stay secondary. That button uses the banner gold. The confirm's **Renew league** button is `{colors.primary}`.
- Pull-to-refresh and swipe-between-tabs stay enhancements. They are not the path to renew, to change year, or to rename.

## Accessibility Floor

Behavioral. Contrast lives in `DESIGN.md`. The floor is WCAG 2.1 Level A. Renewal text that this feature sets clears 4.5:1, including black on both gold button fills and the banner sentence in the active mode's text color. The confirm and the rename save keep the existing emerald button and its white label. That pair does not clear 4.5:1. Implementers do not recolor it.

- The banner's gold fill, gold outline, and gold button are paired with the words **Off-season**, the sentence, and the label **Renew league**. Dark-mode button text is `{colors.on-accent-gold}` on `{colors.accent-gold}`. Light-mode button text is `{colors.on-accent-gold-light-mode}` on `{colors.accent-gold-light-mode}`. The anti-jailed bonus stays gold plus its existing "2 POINTS" treatment.
- Focus is the 2px emerald outline. Focus moves into **renew-confirm** and **league-name-editor** when they open, and back to the control that opened them when they close.
- The edit icon's accessible name is "Edit league name". The year control's accessible name is "Season".
- A polite live region announces "Off-season. Renew league." when the banner appears, "League renewed. Invitations sent." when confirm succeeds, and "Showing {year}." when the year changes.
- Full keyboard access on the banner, both dialogs, and the year control. Touch targets are at least 44px.

## Responsive & Platform

| Breakpoint | Behavior |
|---|---|
| Below 768px | Bottom tabs. Settings is in More. The banner stacks the sentence above a full-width gold **Renew league** button. The year control wraps under the title, end-aligned. Dialogs are full-screen. |
| 768px and up | Top tabs. The banner is one row when it fits: sentence, then the button at least 200px wide. The year control stays on the title row. Dialogs are centered. |

Same features on both. There is no native app and no offline mode. Email remains the way a member comes back: the existing invitation, with its existing deep link.

## Inspiration & Anti-patterns

- **Kept from the product:** the invitation and accept path, the info treatment of a test league, emerald for primary actions off the banner, gold for the anti-jailed bonus, one dialog at a time, permanent delete unchanged.
- **Rejected — a new league plus a roster copied by hand.** That was the MVP workaround. Renewal opens the next season of this league.
- **Rejected — adding non-admin members automatically.** They are absent until they accept. League admins stay without an invite.
- **Rejected — a new invitation email or a second signup path.**
- **Rejected — a year control on Picks, Rules, Admin, Invites, Settings, or the landing page.**
- **Rejected — weekly commentary on Standings, History, or Results.** Past seasons on those three pages show that year's own data. This overrides the commentary spec there.
- **Rejected — a new brand color, or an emerald button on the gold banner.** The banner fill is faded gold, the outline is gold, and the banner's **Renew league** button is that same gold. Confirm and rename stay emerald.
- **Rejected — editing league type or any other settings field from the rename.**
- **Rejected — a paid or subscription renewal.**

## Key Flows

### CAP-1 — Off-season banner (Mike, league admin, morning after the last week is scored)

1. Mike opens the league landing page.
2. That season's final week has been scored. The page title is the league name.
3. **renew-banner** is under the title. It reads **Off-season**, then "This season is over. Renew this league for the new season."
4. **Climax:** He presses **Renew league**. **renew-confirm** opens. No invitation has been sent.
5. Failure: the final week is not scored yet. The banner is absent, and there is no renewal action.

The superuser on the same page gets the same banner and the same climax. After a renewal they confirmed, they are still not on the roster and still cannot pick.

### CAP-2 — Confirm renewal and invite (Mike, still on that confirm)

1. The dialog asks him to confirm he intends to renew this league for the new season.
2. The body reads: "Renew this league for the new season. Every non-admin member from the ended season gets the existing invitation, once." That includes Jessica, who recorded no picks.
3. **Climax:** He presses **Renew league**. The invitation sends. The dialog closes. The banner is gone. Mike is still a participant and can administer the league while the others are away. Sarah's existing account is still Sarah when she accepts.
4. Failure, dismiss: he presses **Cancel**. No email sends. The banner is still there.
5. Failure, send: the dialog stays open with "The league was not renewed. Try again." He can confirm again. A completed renewal does not send a second time.

The superuser can open this same confirm from the banner and reach the same climax. The superuser is not invited, does not appear on the roster, and cannot pick.

### CAP-2 — Accept the invitation (Sarah, that evening, on her phone)

1. Sarah opens the existing invitation email.
2. She already has an account. She signs in, or accepts immediately because she is already signed in as that email.
3. **Climax:** She is in the new season of the same league, as the same person the book already uses. She lands in the league with no new signup path.
4. Failure: she is signed in as someone else. She is told to switch accounts, then she joins.
5. A superuser email cannot accept an invitation.

A new address on the same invitation creates an account, then joins. There is no second signup path.

### CAP-3 — Review an earlier season (Sarah, later that week, curious about a prior year)

1. Sarah opens Standings. The year control shows the current season year, even if she has not made a pick in it.
2. She opens the control. Earlier years she belonged to this league are listed, including a year she recorded no picks. A year she was not in the league is absent.
3. She chooses that earlier year.
4. **Climax:** Standings shows that year's data, including that year's **biggest loser**. Weekly commentary is not on the page. History (My Picks) and Results still show whatever year each of those pages has selected.
5. Failure: the year has no picks or no scored weeks. The control still offers it. The page shows its existing empty state for that year.

### CAP-4 — Change the league name (Mike, on League settings)

1. Mike opens Settings. **League name** shows the current name, with an edit icon beside the value.
2. He activates "Edit league name". **league-name-editor** opens. The current name is in the field.
3. He types a new unique name and saves.
4. **Climax:** The dialog closes. The landing title, and every other place the name is used, shows the new name.
5. Failure: the name is blank ("Enter a league name.") or another league already has it ("Another league already has this name."). Nothing is saved. The inline error appears. The landing title stays as it was.

The superuser can open the same editor and reach the same climax. A member has no edit icon.
