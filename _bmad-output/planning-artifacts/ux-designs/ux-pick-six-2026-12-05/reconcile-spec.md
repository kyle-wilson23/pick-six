# Spec reconcile — League renewal

## Method

Compared `_bmad-output/specs/spec-league-renewal/SPEC.md` to `DESIGN.md` and `EXPERIENCE.md` in this folder. The spec memlog was used only for decisions the SPEC carries. Neither the source nor the spines were edited. A gap counts only when the spine does not bind a user-visible requirement and two implementers could ship incompatible UX. Rules the spines state on purpose are not misses. The gold banner treatment (10% gold fill, solid gold outline, gold Renew league button, emerald confirm and rename) is a Kyle decision and is not a gap against the spec's "accent gold" line.

**1 real miss, closed after this note was written.** The spines now bind the active color mode: dark gold `#FFD700` with black text, light gold `#B8860B` with black text, and the banner sentence uses the active mode's text color.

## 1. Banner gold does not follow the active color mode

- **Spec location:** CAP-1 success — "It uses the existing accent gold for the active color mode and has a Renew league action."
- **Dropped:** Which gold is used when light mode is the active color mode. `EXPERIENCE.md` Foundation says permanent dark mode. `DESIGN.md` Colors says permanent dark mode and that there is no light palette, then says the banner and its button follow the mode and names light-mode gold. The frontmatter repeats both: dark gold `#FFD700`, and light-mode gold `#B8860B` "if that mode is on."
- **Implementers diverge:** Yes. One paints the banner and its **Renew league** button with dark gold `#FFD700` and black text on a light-mode page. Another uses light-mode gold `#B8860B` and white text on that button, because that mode is on. Those are different banners. The 10% fill, solid outline, gold button, and emerald confirm are not this miss.

## Checked and not counted

CAP-1: the banner is absent until that season's own final week is scored, for a production league and for a test league; only a league admin or the superuser sees it on `/leagues/[leagueId]`; **Renew league** starts the renewal; a member sees no banner; after success it stays hidden until the next season's final week is scored. The words **Off-season** and the sentence are a stated rule. The 10% gold fill, gold outline, gold **Renew league** button, and emerald confirm are the Kyle decision above.

CAP-2: **Renew league** asks them to confirm they intend to renew this league for the new season; the existing invitation sends only after that confirmation, and only once for that ended season; every non-admin member is invited, including one who recorded no picks; every league admin stays a participant with no invite and no acceptance; the superuser is not invited, is not on the roster, and cannot pick; a superuser email cannot accept; everyone else is absent until they accept; an existing account is the same person the book already uses; someone who does not return stays in the book. The accept path is the existing one: sign in, accept immediately if already that email, switch accounts if signed in as someone else, or create an account for a new address. **Cancel** sends nothing. Failed-confirm copy is a stated rule.

CAP-3: standings, history (**My Picks**), and results each have a year control at the top right, aligned with the page title. It defaults to the current season year, including when this person was not a member that year. Every other option is an earlier year they were a member of this league, including a year with no picks. Choosing one shows that year's data on that page. Standings includes that year's **biggest loser**. Weekly commentary does not appear on these pages. The narrow-row wrap, the per-page choice kept for the visit, and the reused empty states are stated rules.

CAP-4: an edit icon beside the **League name** value on league settings opens one dialog for a league admin or the superuser. A member has no icon. A new unique name is stored and shows everywhere it is used, including the landing title. A blank name or a name another league already has is not saved. League type and every other settings field stay.

Constraints and non-goals that are bound: this same league, no second league record; no new invitation email or second signup path; non-admin members are not added automatically; no year control on Picks, Rules, Admin, Invites, Settings, or the landing page; no paid or subscription renewal; the past-season override on those three pages is that year's own data, and commentary stays off them. Other member pages, and how weekly commentary is written, stay as they are: the spines add the banner, the confirm, the year control, and the name editor, and inherit the rest. "Commissioner" is not an on-screen label; the spine says **league admin**.

## Dropped qualitative ideas

The spec states no tone or voice. The Why's reason for keeping the book — weekly commentary already uses it — is not restated. The behavior is bound (same person, imported years stay, a person who does not return stays in the book), so this is not an implementer-divergence gap. "While they are away" is in the confirm flow. The on-screen word **league admin** is a stated rule, not a dropped voice.
