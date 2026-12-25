# Architecture reconcile — league renewal

Compared UX constraints in `_bmad-output/planning-artifacts/architecture.md` to `DESIGN.md` and `EXPERIENCE.md`. Neither side was edited.

A miss counts only when an architecture rule about routes, roles as experienced, email, or visible states would make two implementers build different renewal UX, and the spines do not bind it. Constraints were limited to what a person sees or can do during league renewal. Missing backend design was not treated as a UX gap. The route tree is illustrative. Renewal and the superuser are specified in the league-renewal spec and carried by the spines. Their absence from the architecture is a follow-up for that document, not a hole in the spines.

## Real misses

None.

Checked and already bound: league landing at `/leagues/[leagueId]`; league settings as the rename surface; History, Results, and Standings as the year-control pages; league admin as the on-screen role and as a participant who is not re-invited; forbidden access for someone not in the league; the existing invitation and its four accept states; confirm sends once and Cancel sends nothing; test-league banner stays distinct while renewal reuses the existing invitation; dialog and inline errors; skeleton and in-flight confirm; dark theme, emerald and gold, mobile and desktop parity, WCAG 2.1 A, no offline mode, prizes outside the product, permanent delete unchanged.

## Downstream notes

### Superuser

The architecture has two roles, league admin and participant. An admin is also a full participant. It has no superuser. The spines add one: same banner, confirm, and rename as a league admin; not invited; not on the roster; cannot pick; a superuser email cannot accept an invitation. Architecture needs a role model for that person. The spines already say what they see and what they cannot do.

### Renewal is not in the architecture

The architecture does not model renewing a league, a renewal status, or carrying members into a new season. Invitation is an email link that completes signup. The illustrative tree has login, signup, the league list, picks, standings, rules, admin, and app-level settings. It has no league landing, History, Results, or league-scoped settings.

The spines already bind those surfaces and the accept states: a new address creates an account, an existing account signs in, someone already signed in as that email accepts immediately, and someone signed in as a different person is told to switch accounts. Architecture needs routes, membership across seasons, and the invitation accept path brought in line with that. That work follows the spines. It is not a spine gap.
