# Reconcile UX specification — league renewal

## Method

Hard rules were read from `ux-design-specification.md` (experience principles, visual foundation, consistency patterns, responsive and accessibility). They were compared only to the renewal delta in `DESIGN.md` and `EXPERIENCE.md`: the off-season banner, confirm, year control, league name editor, and the reused invitation path. `.memlog.md` wins where a spine conflicts with a recorded decision. A miss is a hard rule that would change that delta, where the spines neither inherit it nor record an exception, so two implementers could diverge. Surfaces left on the existing product are inheritance, not gaps.

## Real misses

### 1. Light-mode off-season banner

The spec's hard rule is permanent dark mode and no light palette. The memlog records the same, with no light-mode decision. `DESIGN.md` repeats "There is no light palette," then defines light-mode gold (`#B8860B`, `#8B6914`, white label) and says the banner and its **Renew league** button follow the mode "if that mode is on." That is not recorded as an exception. White on `#B8860B` is about 3.3:1, short of the inherited 4.5:1 text rule. One implementer ships the banner dark-only. Another ships the light tokens.

### 2. Emerald confirm and rename contrast

The spec requires 4.5:1 for text and sets primary-button text to white on `#2ECC71`. `DESIGN.md` inherits that pair for **Renew league** on the confirm and for rename save, and states that the pair clears 4.5:1. It does not. White on `#2ECC71` is about 2.1:1. No exception is recorded. One implementer ships the stated pair. Another changes the fill or the label to meet the ratio.

## Explicit exceptions

### Gold is not reserved for the anti-jailed bonus

The off-season banner uses a 10% gold fill, a solid gold outline, and a gold **Renew league** button. Confirm and rename stay emerald. The anti-jailed bonus stays gold plus its existing "2 POINTS" treatment. Recorded as a memlog override and in both spines.

### Renewal success is not an admin snackbar

The spec confirms admin actions with a 4-second snackbar. The spines reject a success toast in place of the banner leaving. Success is the dialog closing, the banner leaving, and a polite live region: "League renewed. Invitations sent."

### A failed confirm stays in the dialog

The spec uses a full-width Alert with retry for network and system errors. **renew-confirm** stays open with "The league was not renewed. Try again." The primary action can be pressed again. A completed renewal does not send twice.

## Hard rules the spines inherit by reference

- Pick submission, live validation, deadline lock, and hiding a participant's team from the admin before the deadline.
- Permanent delete stays the existing high-friction control: red button, modal, league name, typed `delete`.
- Dialog and field patterns not rewritten here: focus trap, visible dismiss, labels above fields, blur validation, error icon, and an in-flight spinner on the primary button.
- Rolling 30-day sessions, email deep links, and the existing accept path, including the switch-account case.
- No native app, no offline mode, full device parity, and MUI theme tokens for every control these spines do not override.
- WCAG 2.1 A mechanics beyond the two contrast misses: not by color alone, visible focus, keyboard access, and 44px minimum targets.
