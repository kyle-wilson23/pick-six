# PRD reconcile — League renewal

## Method

Compared the renewal lines in `_bmad-output/planning-artifacts/prd.md` with `DESIGN.md` and `EXPERIENCE.md` in this folder. The UX memlog wins on conflict. The league-renewal spec is the behavior. Neither the PRD nor the spines were edited.

Scope is league renewal only. A gap counts when a renewal-relevant PRD requirement is unbound and two implementers could ship incompatible UX. A Year 2 line that asks for more than the spec, where the spine follows the spec, is an intentional narrowing.

This work is the PRD's later **Renew League for New Season**. The PRD line "create a new league and transfer the roster by hand" is the Season 2 workaround this replaces (`prd.md`, both "Explicitly Out of MVP Scope" lists, and the scope rationale). That workaround is not a gap.

Bound in the spines: the renew action after that season's final week is scored, confirm then one invitation send, the same league continued, past-year review on standings, history (My Picks), and results, and the league name edit. The book and imported years stay, which is this UX's reading of "archive previous season data while initializing new season."

## Real misses

None.

## Intentional narrowings

### Roster remove and replace

The PRD's Year 2 renewal and roster lines ask to remove and replace participants between seasons, invite new participants to replace departing members, manage active/inactive status, and track historical participation across seasons (`prd.md`, Growth "Season 2 Enhancements" — League Renewal Workflow and Roster Management; Phase 2 "Participant roster management").

The spine follows the spec. Every non-admin member from the ended season gets the existing invitation, including someone who recorded no picks, and is absent until they accept. Every league admin stays a participant with no invite. The superuser is not invited. Renewal has no remove, replace, or active/inactive control. Seasons this person belonged to, including a year with no picks, are the year control.

Two implementers following the spine ship that roster. The wider roster editor is an intentional narrowing.

### Automatic roster and settings transfer

The PRD asks to automate roster and settings transfer, and to carry league settings forward with an option to adjust, including an option to adjust rules (`prd.md`, Phase 2 "Renew League for New Season"; Growth "Carry forward league settings with option to adjust").

The spine follows the spec. Renewal keeps this same league, so the settings already on it stay. The renewal edit is the league name. League type and every other settings field stay as they are. Non-admin members are invited; renewal does not add them as participants.

Two implementers following the spine ship that outcome. An adjust-settings step, and adding the full roster automatically, are an intentional narrowing.

### Season-over-season comparison

The PRD's archive lines ask to compare participant performance across seasons, and to offer historical season comparison along with navigation (`prd.md`, Growth "Historical Archives"; Phase 2 "Historical season comparison and navigation").

The spine follows the spec. Standings, history (My Picks), and results each offer a year control. Choosing a year shows that year's own data on that page. Standings includes that year's biggest loser. Each page keeps its own year for the visit. Navigation across a member's seasons is in the spines. A comparison of participants across seasons is an intentional narrowing.

## Qualitative ideas not carried

The PRD frames a return as a feeling: admin time saved, stress reduced, and pride; participant praise and a preference for the new system; "I can't imagine going back to the old way"; and "try it for one season" as positioning (`prd.md`, Business Success — supporting renewal indicators, the post-season signal, and the adoption-risk mitigation). The spines' sentences stay operational: **Off-season**, who receives the existing invitation, and **Cancel**. That satisfaction language and that positioning are absent from the renewal copy.
