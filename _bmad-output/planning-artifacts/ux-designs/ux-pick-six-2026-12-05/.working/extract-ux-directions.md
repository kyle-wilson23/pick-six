# Extract: ux-design-directions.html

Source (not modified): `_bmad-output/planning-artifacts/ux-design-directions.html`

Facts below are copied from that file. Where a field is absent, this extract says so.

## 1. What the file is

A single self-contained HTML page. Document title, verbatim: `Pick Six - Design Direction Showcase`.

It is one visual system shown as a clickable showcase, not a comparison of alternative directions. The fixed nav (`PICK SIX`) switches sections. There is no second palette, type system, or shape system.

Nav labels, verbatim, in order:

- `Landing` (default visible: `showcase-tab active` and `section active`)
- `Pick Interface`
- `Standings`
- `Admin`
- `Design Tokens`
- `Components`
- `Desktop: Landing`
- `Desktop: Picks`
- `Desktop: Standings`
- `Desktop: Admin`

Mobile sections use `max-width: 480px`. Desktop sections use class `desktop-section` (`max-width: 1200px`) and a view label, verbatim: `Desktop · 960px`.

Body font stack: `'Inter', -apple-system, BlinkMacSystemFont, sans-serif`. Inter is loaded from Google Fonts at weights 400, 500, 600, 700. Body also sets `font-variant-numeric: tabular-nums`.

## 2. Directions

The file defines one direction. It does not give that direction a separate name beyond the document title and the wordmark `PICK SIX`.

### Direction: `Pick Six - Design Direction Showcase`

**Name (verbatim):** `Pick Six - Design Direction Showcase`. On-screen wordmark: `PICK SIX`.

**One-line posture:** The file does not state a posture, mood line, or design rationale. Closest product copy, verbatim:

- Landing tagline: `Your NFL pick'em league, automated. Make your weekly pick with everything you need in one place.`
- Design Tokens section description: `Color palette and visual foundation`
- Components section description: `Interactive component examples`

**Colors:** All `:root` tokens, as written.

Backgrounds:

| Token | Hex |
| --- | --- |
| `--bg-default` | `#121212` |
| `--bg-paper` | `#1E1E1E` |
| `--bg-elevated` | `#2A2A2A` |
| `--bg-overlay` | `#333333` |

The Design Tokens section labels these swatches, verbatim: `Default`, `Paper`, `Elevated`, `Overlay`.

Primary and semantic:

| Token | Hex | Swatch label in the tokens section |
| --- | --- | --- |
| `--primary` | `#2ECC71` | `Primary` |
| `--primary-light` | `#58D68D` | not shown as a swatch |
| `--primary-dark` | `#27AE60` | `Primary Dark` |
| `--success` | `#2ECC71` | not shown as a swatch (same hex as primary) |
| `--warning` | `#F5A623` | `Warning` |
| `--warning-light` | `#F7C258` | not shown as a swatch |
| `--error` | `#EF5350` | `Error` |
| `--info` | `#42A5F5` | `Info` |
| `--gold` | `#FFD700` | `Gold Accent` |
| `--gold-light` | `#FFE44D` | not shown as a swatch |

Text (rgba, no hex in the file):

| Token | Value |
| --- | --- |
| `--text-primary` | `rgba(255,255,255,0.87)` |
| `--text-secondary` | `rgba(255,255,255,0.60)` |
| `--text-disabled` | `rgba(255,255,255,0.38)` |
| `--text-hint` | `rgba(255,255,255,0.30)` |

Other colors written in CSS or inline styles (not named as tokens):

- `#fff` on primary buttons, active showcase tab, landing CTA, user avatar, error swatch label
- `#000` on jailed tag, gold/bonus tag, primary and gold swatch labels
- Submitted pick banner fill: `rgba(46, 204, 113, 0.15)`; 4px left border uses `--success`
- Locked pick banner fill: `rgba(66, 165, 245, 0.15)`; left border and accent text use `--info`
- Jailed callout fill: `rgba(245, 166, 35, 0.1)`; border: `rgba(245, 166, 35, 0.3)`
- Standings highlight row: `rgba(46, 204, 113, 0.08)`
- Anti-jailed card border: `rgba(255, 215, 0, 0.3)`
- Team row hover: `rgba(255,255,255,0.05)`
- Admin `submitted` status: `rgba(46,204,113,0.15)` text `--primary`
- Admin `pending` status: `rgba(245,166,35,0.15)` text `--warning`
- Submitted badge in Components: same `rgba(46,204,113,0.15)` / `--primary`
- Pending badge in Components: same `rgba(245,166,35,0.15)` / `--warning`
- Error popup shadow: `0 8px 32px rgba(0,0,0,0.5)`; border uses `--error`
- Landing and desktop-landing background, two layered gradients: `linear-gradient(180deg, rgba(18,18,18,0.4) 0%, rgba(18,18,18,0.95) 100%)` over `linear-gradient(135deg, #1a3a2a 0%, #121212 50%, #1a2a3a 100%)`. Desktop landing uses `135deg` for both layers and the same hex stops.

Team-logo fills appear only as sample content on circles, not as system tokens: `#E31837` (KC), `#0076B6` (LAC), `#00338D` (BUF), `#008E97` (MIA), `#004C54` (PHI), `#003594` (NYG and DAL), `#5A1414` (WAS), `#A71930` (SF), `#AA0000` (ARI), `#0B2265` (logo text `NYG` on the Packers row), `#0C2340` (CHI).

**Type:** Family is Inter (stack above). The Components section titles a block `Typography Scale` and lists these samples verbatim:

- `H1 - 28px Bold` (rendered 28px / weight 700)
- `H2 - 24px Bold` (24px / 700)
- `H3 - 20px Semi-Bold` (20px / 600)
- `Body 1 - 16px Regular` (16px / 400, `--text-secondary`)
- `Caption - 12px Regular` (12px / 400, `--text-disabled`)
- `Overline - 11px Semi-Bold` (11px / 600, uppercase, `letter-spacing: 0.5px`, sample color `--warning`)

Other sizes written in CSS, not in that scale list: section title 24px/700; section description 14px; landing wordmark 48px/700 with `letter-spacing: -1px` (desktop landing 56px); desktop app logo 18px/700 with `letter-spacing: -0.5px`; landing tagline 18px (desktop 20px); primary submit 14px/600; landing CTA 16px/600; bottom-tab label 10px/500 with 20px icon; showcase tabs 13px/500; matchup time 12px/500; team name and odds 14px/500; tags 9px/700 (picked tag 8px; bonus tag 10px); standings header 11px/600 uppercase.

**Shape:** Radius tokens, labeled in the tokens section:

| Token | Label | Value |
| --- | --- | --- |
| `--radius-sm` | `SM` | `8px` |
| `--radius-md` | `MD` | `12px` |
| `--radius-lg` | `LG` | `16px` |
| `--radius-xl` | `XL` | `24px` |

Usage in the same file: cards, inputs, submit buttons, landing CTA, banners, jailed callout, desktop frame, and app bar top corners use `LG` (16px). Team rows inside a card use `MD` (12px). Tags, admin status chips, and the view label use `SM` (8px). `XL` (24px) is shown only on the radius swatch. Team logos, banner logos, user avatars, and sidebar team marks are circles (`border-radius: 50%`). Selected matchup uses a 2px border in `--primary`. Jailed matchup uses a 2px border in `--warning`. Pick banners use a 4px left border.

**Density:** The file does not name a density (no "compact", "comfortable", or similar). Spacing that is written:

- Mobile column `max-width: 480px`; desktop section `max-width: 1200px`; desktop view label `Desktop · 960px`
- Section padding `80px 24px 40px`; bottom-nav pages add `padding-bottom: 80px`
- Matchup card padding 16px, margin-bottom 12px; desktop grid is 2 columns with `gap: 16px` and cards at `margin-bottom: 0`
- Desktop content padding `24px 32px`; standings layout `1fr 360px` with `gap: 32px`; admin layout two columns with `gap: 32px`
- Desktop app bar height 56px, horizontal padding 32px
- Token grid is 2 columns with `gap: 12px`
- Submit button padding `14px 24px`, full width on mobile; desktop pick submit is `max-width: 280px` and right-aligned
- Landing CTA padding `16px 48px`

**Component notes** (names from CSS comments and visible headings):

- `Pick Status Banner`: submitted state (green tint, team circle, "Your pick is submitted") and `locked` state (info tint, lock icon, "Your pick is locked in").
- `Deadline Countdown`: time in `--warning`; class `urgent` switches time to `--error` at 18px/700. The showcase does not render an `urgent` example.
- `Jailed Team Callout`: warning-tinted box. Mobile copy: `Jailed Team: Kansas City Chiefs` and `Biggest favorite this week. Cannot be selected directly.` Desktop copy shortens to `Jailed: Kansas City Chiefs` and `Biggest favorite this week`.
- `Matchup Card`: states present in CSS are default, `:hover` (`--bg-elevated`), `selected` (primary border), `jailed` (warning border, opacity 0.7, `cursor: not-allowed`), `picked` (opacity 0.5, `cursor: not-allowed`), `anti-jailed` (gold border at 0.3 alpha). Rendered examples use `anti-jailed` and `selected`. A disabled team inside a card is grayscale 70% and opacity 0.5. Header shows kickoff time and weather. Odds sit on the team row. Bonus tag text in the pick screens: `2 PTS`.
- Tags: `JAILED` (warning fill, `#000` text), `PICKED` / sample `WK 2` and `PICKED WK 3` (overlay fill, disabled text), bonus `2 PTS` and Components sample `2 POINTS` (gold fill, `#000` text). Components also shows `SUBMITTED` and `PENDING`.
- `Submit Button`: primary fill, `#fff` text, `LG` radius. Hover uses `--primary-dark`. Disabled uses `--bg-overlay` and disabled text. Components also shows `Secondary Button` (paper fill, overlay border) and `Disabled Button`.
- `Tab Bar` (mobile, fixed bottom): `This Week`, `Standings`, `History`, `Rules`. Admin mobile adds `Admin`. Active item uses `--primary`.
- Desktop `Top Tab Bar`: wordmark `PICK SIX`, tabs `This Week`, `Standings`, `History`, `Rules` (Admin screen adds `Admin`), user name plus circular avatar. Active tab is primary text with a 2px primary bottom border.
- `Standings Table`: columns `#`, `Participant`, `Record`, `Pts`. Points use `--primary` and weight 700. Row class `highlight` tints the current-looking row. Caption on the screen: `Updated after Week 4 · Tuesday reveal`.
- Desktop standings add sidebar cards titled `Your Pick History` and `Season Stats`. Win result class uses `--primary`; loss uses `--error`. Stats labels present: `Points`, `Record`, `Bonus Points` (value color `--gold`), `Rank`.
- Landing: wordmark, tagline, button `Join Your League`, link `Already have an account? Log in`, feature labels `Live NFL Odds`, `Real-time Validation`, `Auto Standings`, `60-Second Picks`. Desktop landing adds a `Week 5 Preview` card.
- `Error Popup`: hidden until script adds `.show`. Message verbatim: `Jailed team cannot be chosen`. Border `--error`, surface `--bg-elevated`, `LG` radius, `popIn` animation.
- `Input Field`: paper fill, overlay border, `LG` radius; focus border `--primary`; placeholder uses `--text-hint`. Components labels: `Email Address`, `Password`.
- `Admin Override Card` / admin cards: status chips `Submitted` and `Pending`. Section headings `Submission Status` and `Tuesday Email`. Mobile admin button `Preview Tuesday Email` uses `--info` fill. Desktop admin adds `Subject Line`, `Preview Email` (`--info`), `Send Now` (`--primary`), and a `Week Overview` card with labels `Submitted`, `Pending`, `Total`, `Completion`.

Script behavior in the file: `selectCard` refuses cards with class `jailed` or `picked`. If the card is `jailed`, it shows the error popup for 2 seconds. Otherwise it clears `selected` on other non-jailed, non-picked cards and selects the clicked card.

## 3. Chosen, recommended, or winner

None. The file never uses "chosen", "recommended", or "winner" for a direction (the only "chosen" string is the error `Jailed team cannot be chosen`).

`Landing` is the default open tab (`class="showcase-tab active"` and `class="section active"`). The file does not describe that as a selection among directions.

## 4. Do / don't or brand rules

No do/don't list, brand-voice rules, or written design principles appear in the file.

The only explicit prohibition in copy or script is about product behavior, not visual brand: jailed teams cannot be selected (`Cannot be selected directly.` / `Jailed team cannot be chosen`), and cards marked `jailed` or `picked` are not selectable.

## 5. UI library

None named. The file does not mention MUI, Material UI, shadcn, Chakra, Radix, Tailwind, or any other component library. Styling is hand-written CSS plus one Google Fonts stylesheet for Inter. Token names such as `--bg-paper` and `--primary` are not tied to a library in the file.
