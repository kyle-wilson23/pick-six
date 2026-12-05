---
name: pick-six
description: League renewal on the existing Pick Six dark sports system. Material-UI. This file records the inherited tokens and the renewal deltas only.
status: final
sources:
  - _bmad-output/specs/spec-league-renewal/SPEC.md
  - _bmad-output/planning-artifacts/prd.md
  - _bmad-output/planning-artifacts/ux-design-directions.html
  - _bmad-output/planning-artifacts/ux-design-specification.md
  - _bmad-output/planning-artifacts/architecture.md
updated: 2026-12-05
colors:
  # Permanent dark mode is the product default. Unlisted MUI palette slots inherit the UX specification.
  background-default: '#121212'
  background-paper: '#1E1E1E'
  background-elevated: '#2A2A2A'
  background-overlay: '#333333'
  primary: '#2ECC71'
  primary-light: '#58D68D'
  primary-dark: '#27AE60'
  primary-contrast: '#FFFFFF'
  warning: '#F5A623'
  error: '#EF5350'
  info: '#42A5F5'
  accent-gold: '#FFD700'
  accent-gold-light: '#FFE44D'
  accent-gold-dark: '#E5C100'
  on-accent-gold: '#000000'
  # When light mode is on, the banner and its button follow that mode.
  accent-gold-light-mode: '#B8860B'
  accent-gold-dark-light-mode: '#8B6914'
  on-accent-gold-light-mode: '#000000'
  text-primary-light-mode: '#1A1A1A'
  text-primary: '#FFFFFF'
  text-secondary: '#FFFFFF'
  text-disabled: '#FFFFFF'
typography:
  # Inter is the only family. The ramp inherits the UX specification.
  # text-primary / text-secondary / text-disabled render at 87% / 60% / 38% white.
  title:
    fontFamily: Inter
    fontSize: 28px
    fontWeight: '700'
    lineHeight: '1.2'
  body:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: '1.5'
  label:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '500'
    lineHeight: '1.4'
  button:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: '1.25'
rounded:
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
spacing:
  # 4px base grid. Unlisted steps inherit MUI spacing().
  '1': 4px
  '2': 8px
  '3': 12px
  '4': 16px
  '5': 24px
  '6': 32px
  margin-mobile: 16px
  control-height: 48px
  content-max: 960px
components:
  renew-banner:
    background: '{colors.accent-gold}'
    background-opacity: '10%'
    border: '{colors.accent-gold}'
    foreground: '{colors.text-primary}'
    radius: '{rounded.lg}'
    action-background: '{colors.accent-gold}'
    action-foreground: '{colors.on-accent-gold}'
    action-pressed: '{colors.accent-gold-dark}'
    background-light-mode: '{colors.accent-gold-light-mode}'
    border-light-mode: '{colors.accent-gold-light-mode}'
    action-background-light-mode: '{colors.accent-gold-light-mode}'
    action-foreground-light-mode: '{colors.on-accent-gold-light-mode}'
    action-pressed-light-mode: '{colors.accent-gold-dark-light-mode}'
  renew-confirm:
    background: '{colors.background-elevated}'
    foreground: '{colors.text-primary}'
    radius: '{rounded.lg}'
    action-background: '{colors.primary}'
    action-foreground: '{colors.primary-contrast}'
  year-control:
    background: '{colors.background-paper}'
    foreground: '{colors.text-primary}'
    border: '{colors.background-overlay}'
    radius: '{rounded.lg}'
    height: '{spacing.control-height}'
  league-name-editor:
    background: '{colors.background-elevated}'
    foreground: '{colors.text-primary}'
    radius: '{rounded.lg}'
    action-background: '{colors.primary}'
    action-foreground: '{colors.primary-contrast}'
    error: '{colors.error}'
---

## Brand & Style

Pick Six is a private NFL pick'em for a small league. The visual system is already a permanent dark sports interface: charcoal surfaces, emerald for the action that moves the week forward, and gold for the one special score. League renewal does not restyle the product. It adds an off-season banner, a confirm, a year control, and a name editor on top of that system.

Material-UI is the component library. This file records the tokens renewal touches and the four new pieces. Everything else inherits the UX specification and the MUI theme as they stand.

The off-season should feel like the season book closing, then one clear next step. On the landing page, gold is that whole moment: a faded gold banner, a gold outline, and a gold **Renew league** button. Emerald stays the primary action everywhere else, including the confirm and the rename save. When light mode is on, only **renew-banner** and its button use the light-mode gold tokens.

## Colors

Permanent dark mode is the product default. **renew-banner** and its button follow the active color mode.

- **Canvas (`{colors.background-default}`)** is the page. **Paper (`{colors.background-paper}`)** is cards. **Elevated (`{colors.background-elevated}`)** is the confirm and the rename dialog. **Overlay (`{colors.background-overlay}`)** is borders on secondary controls.
- **Emerald (`{colors.primary}`)** is the primary action on the confirm and the rename save. Hover `{colors.primary-dark}`. Text on that fill is `{colors.primary-contrast}`. White on `#2ECC71` is that locked pair. It does not clear 4.5:1. `{colors.primary-light}` stays on the inherited ramp. Renewal does not use it.
- **Gold (`{colors.accent-gold}`)** is the anti-jailed bonus and, in dark mode, the off-season banner: 10% fill, 1px outline, and the **Renew league** button. Pressed is `{colors.accent-gold-dark}`. Button text is `{colors.on-accent-gold}`. Black on `#FFD700` clears 4.5:1. In light mode those same roles use `{colors.accent-gold-light-mode}` (10% fill, outline, and button), `{colors.accent-gold-dark-light-mode}` (pressed), and `{colors.on-accent-gold-light-mode}` (button text). Black on `#B8860B` clears 4.5:1. `{colors.accent-gold-light}` stays on the inherited ramp. Renewal does not use it. Gold is never the only signal.
- **Warning (`{colors.warning}`)** stays the jailed team and deadline urgency. **Error (`{colors.error}`)** stays validation and destructive actions. **Info (`{colors.info}`)** stays the test-league banner, so a rehearsal league and the off-season banner can sit on the same page and still read as different facts.
- **Text** inherits the UX specification. In dark mode, `{colors.text-primary}` is white at 87% opacity, `{colors.text-secondary}` at 60%, `{colors.text-disabled}` at 38%. The frontmatter hex is `#FFFFFF` because the token spec wants a hex. In light mode, the banner label and sentence use `{colors.text-primary-light-mode}`.

## Typography

Inter only, weights 400, 500, 600, and 700. The rest of the ramp inherits the UX specification (`h1` 28px mobile / 36px desktop, down through caption and overline). Numbers use tabular figures.

Renewal uses `{typography.title}` for the page title the year control aligns to, `{typography.body}` for the banner and dialog sentences, `{typography.label}` for **League name**, and `{typography.button}` for **Renew league**.

## Layout & Spacing

The 4px grid is unchanged: `{spacing.1}`, `{spacing.2}`, `{spacing.3}`, `{spacing.4}`, `{spacing.5}`, `{spacing.6}`. Page padding is `{spacing.margin-mobile}` on small screens. Content caps at `{spacing.content-max}` and stays centered. Controls that submit or save are `{spacing.control-height}` tall. Touch targets are at least 44px.

The off-season banner sits on the league landing page under the title row and under the test-league banner when that banner is present, above the roster. The year control sits on the title row, end-aligned. On a narrow row the title takes the first line and the control wraps beneath it, still end-aligned.

Mobile is below 768px. Desktop is 768px and up. Both get the same actions.

## Elevation & Depth

Depth stays tonal: `{colors.background-default}` then `{colors.background-paper}` then `{colors.background-elevated}`. The banner does not add a shadow. Dialogs use the existing modal scrim, black at 50%. A selected or focused control uses a 2px `{colors.primary}` outline with a 2px offset.

## Shapes

`{rounded.sm}` for chips. `{rounded.md}` for status bands that are not the renewal banner. `{rounded.lg}` is the dominant radius: banner, buttons, inputs, dialogs, and the year control. `{rounded.xl}` stays unused. Avatars stay circles.

## Components

Buttons, dialogs, selects, text fields, icon buttons, alerts, and skeletons keep the UX specification. The pieces below are the renewal deltas.

- **renew-banner** — Drawn in `mockups/key-renew-banner.html`. Same construction as the jailed callout: a tinted card with a colored edge, in gold. Fill is the active mode's gold at 10% opacity: `{colors.accent-gold}` in dark mode, `{colors.accent-gold-light-mode}` in light mode. Outline is 1px solid of that same gold, `{rounded.lg}`. Label **Off-season** in `{typography.label}`, then one sentence in `{typography.body}`. Those words use the active mode's text: `{colors.text-primary}` in dark mode, `{colors.text-primary-light-mode}` in light mode. The action is **Renew league**, filled with that same gold. Dark mode: text `{colors.on-accent-gold}`, pressed `{colors.accent-gold-dark}`. Light mode: text `{colors.on-accent-gold-light-mode}`, pressed `{colors.accent-gold-dark-light-mode}`. The button color is the outline color. Words carry the state along with the gold.
- **renew-confirm** — One dialog on `{colors.background-elevated}`, `{rounded.lg}`. Title **Renew league**. The body is the confirm sentence in `EXPERIENCE.md` Voice and Tone. Primary button **Renew league** stays `{colors.primary}`, text `{colors.primary-contrast}`, because this dialog is not the gold banner. The dismiss control is a text button labeled **Cancel**. No second dialog on top.
- **year-control** — A select on the title row. `{colors.background-paper}` fill, 1px `{colors.background-overlay}` border, `{rounded.lg}`, height `{spacing.control-height}`. The visible value is the season year. Focus ring is the 2px emerald outline.
- **league-name-editor** — An icon button beside the **League name** value, 44px target, accessible name "Edit league name". It opens one dialog, same surface as **renew-confirm**. The field label sits above the input. Save is the emerald primary button, `{colors.primary}` with `{colors.primary-contrast}`. Inline error text uses `{colors.error}`.

## Do's and Don'ts

| Do | Don't |
|---|---|
| Inherit the MUI theme and the UX specification for every control not listed here | Introduce a new brand color for the off-season |
| Fill **renew-banner** with 10% of the active mode's gold, outline it in that gold, and fill its **Renew league** button with that same gold. Dark: `{colors.accent-gold}` / `{colors.on-accent-gold}`. Light: `{colors.accent-gold-light-mode}` / `{colors.on-accent-gold-light-mode}` | Put an emerald button on the gold banner |
| Keep the confirm and the rename save on `{colors.primary}` | Turn every primary button gold |
| While the banner is up, its **Renew league** button is the one primary action on the landing page | Put a second primary button beside it |
| Let the test-league banner stay `{colors.info}` | Restyle rehearsal leagues to look like the off-season banner |
| Say the state in words as well as color | Use gold, emerald, or red as the only signal |
| Keep `{rounded.lg}` on the new surfaces | Invent a new radius for renewal |
