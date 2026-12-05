# Architecture extract — UX constraints

Source: `_bmad-output/planning-artifacts/architecture.md` (project pick-six, dated 2026-03-30, completed 2026-04-04, status complete).

Only constraints that change what a person sees, can reach, or must wait for. Names are copied from the architecture. The route tree is labeled there as illustrative; file names may vary.

## 1. Client stack and UI system

- Full-stack web app in the browser: **Next.js + React**, **Next.js App Router**.
- **Material-UI (MUI)** is the UI system, with a **custom dark theme** (emerald primary, gold accent, Inter). MUI is the source of truth for layout and components. Use **Stack** for flex layouts.
- Default rendering is **React Server Components**. Client components only where needed: forms, pick selection, timers, interactive widgets.
- Data loads server-first. Client global state stays minimal: **React context** or **URL / search params**. Prefer URL state for week selection (`?week=3`). Context is for session-scoped UI such as a toast provider.
- Forms: **React Hook Form** with a Zod resolver, for auth and admin forms.
- Errors: show one human-readable message in an MUI **Alert** or **snackbar**. Distinct outcomes the UI must handle: validation failure, unauthenticated, forbidden (not a league member), not found, conflict (duplicate pick), unexpected server error.
- Loading: route-level loading and Suspense; on the client, MUI **Skeleton** or linear progress. Flags named `isLoading` and `isSubmitting`.
- Team logos: `next/image` with static assets or licensed URLs, mapped from `teamId`. No NFL API keys in the client.
- **Weather** is optional UI. First ship a fail-soft **current-conditions** chip for same-day preview. Later, a **forecast at kickoff** chip. Silently omit the chip when the game is outside the provider’s forecast horizon.
- Parity and quality the UI must meet: full **mobile and desktop** parity; persistent pick-status UI; countdown; **WCAG 2.1 Level A** (keyboard, contrast, labels, focus, semantic HTML, key ARIA and announcements).
- Perceived speed: initial load under 3s, route transitions under 1s, time to interactive under 4s, a snappy pick UI, and mobile flows that finish in about 60–90 seconds.

## 2. App surfaces / routes the user can reach

Named target routes inside an authenticated shell, plus auth:

| Surface | Named route |
| --- | --- |
| Login | `(auth)/login` |
| Invitation signup | `(auth)/signup/[token]` |
| League list | `(app)/leagues` |
| Picks | `(app)/leagues/[leagueId]/picks` |
| Standings | `(app)/leagues/[leagueId]/standings` |
| Rules reference | `(app)/leagues/[leagueId]/rules` |
| Admin | `(app)/leagues/[leagueId]/admin` |
| Settings | `(app)/settings` |

Also named as product surfaces, without a separate route in the tree: multi-league creation and admin views, league info for participants, a submission-status dashboard, and admin CSV export of a full league snapshot.

Admin pages sit on the same league route and are **role-gated** (redirect if the person is not an admin).

## 3. Auth and roles as the user experiences them

- **Invitation-based signup**: a token and an email link complete signup. Then **email + password** login, **logout**, and **extended sessions** (rolling about 30 days of activity). Sessions use HTTP-only cookies.
- Two roles: **league admin** and **participant**. An admin is also a full participant. Roster is visible.
- Someone who is not a member of that league is forbidden from its data.
- **Participants** see their own pick anytime. Other people’s picks stay hidden until the **Tuesday reveal**. **Admins** see who submitted anytime, and which team only after that week’s pick deadline.
- Admins can submit or modify a pick **on behalf of a user**, including **after the deadline**, under the same validation rules, with an audit trail the admin can see.
- Admins can permanently delete a league.
- **Not in the MVP experience:** enterprise SSO, and social login (unless added later at no vendor cost). Password-reset email and magic-link sign-in are **not decided**; both are deferred. Auth endpoints are rate-limited; the document does not specify the message a person sees when limited.

## 4. League, season, membership, invite, or renewal data concepts the UI must respect

Verbatim concepts the interface has to honor:

- **League**, **Season**, **membership** (admin vs participant), **invitation** (token + email link).
- A person can belong to **multiple leagues**. Data is isolated per league.
- **`League` or `Season`** stores the **first NFL competition week** (1–18) when the product needs it. **Default is 1.** Week pointers, pick eligibility, and scoring windows follow that value. Do not assume every league starts at Week 1. **Mid-season start** is an added product requirement.
- **18-week season.** Weekly matchups show **moneyline** and **spread**. **Season pick history** exists. Query names called out: `seasonYear`, `week`.
- **One pick per week.** Changes are unlimited **before the deadline**. A **duplicate team** is not allowed. The jailed team is identified automatically.
- **Jailed-team** rules: tie-break is odds, then spread, then seeded random, and that tie-break is transparent to admins. There is an **anti-jailed 2-point** path (`pickAgainstJailed` in the pick payload, alongside `teamId`).
- **Game week** opens at **Tuesday 00:00 `America/New_York`** (**FR26a**), except the league’s **first** competition week, which opens at **`firstKickoff − 7 days`**.
- **Deadline** (**FR26**) is **`firstKickoff − 5 minutes`**. It has **no weekday anchor**. Do not use a Thursday deadline. Invariant: **`windowOpen < deadline < firstKickoff`**. The deadline always comes before kickoff. The server is authoritative; display uses `America/New_York`. The client’s local timezone does not decide the deadline. User-facing copy is **EST-oriented**.
- **Odds are static for the week** after the Tuesday snapshot. If the odds API fails, an admin can correct odds manually.
- Scoring the UI must reflect: **1-point vs 2-point**, standings and history, leaderboard aligned with Monday Night Football completion, **Tuesday updates after MNF**.
- **Pre-season**: a preview week (Week 1 or a configured preview week) can be fetched before the pick window opens, including for integration checks. Epics also name **pre-season preview**, **team logos**, **rehearsal leagues**, and pre-season polish.
- **Test / rehearsal leagues**: optional **league kind** or flag. They use fixture odds, an admin-driven week advance, and a decoupled email policy. They are deletable.
- **Prize money is outside the app.**

The architecture names `League`, `Season`, membership, weeks, and picks as schema concepts. It does not name a renewal record, a renewal status, or a carry-over of membership into a new season.

## 5. Notifications, email, or async moments the user would notice

- **Email is the primary acquisition channel** (invitation link).
- **Tuesday 6:00 PM** league email. The admin can **edit the Tuesday email body before send**. The email includes **deep links** and is **personalized by pick status**.
- **Reminders for missing picks.** The requirements overview describes them as Wednesday/Thursday. The scheduling decision says reminders are **deadline-anchored, not weekday-anchored** (**FR37 / FR38**).
- On the free hosting tier, scheduled jobs can drift by about **±59 minutes**, and schedules are UTC-only. A precise Tuesday 6:00 PM Eastern send can slip. The document treats that drift as a known constraint, with mitigations (a daily “is it time in `America/New_York`?” check, an external scheduler, or a paid tier).
- Email sends are retried. Failed or delayed delivery is an operational outcome; the document does not specify in-app copy for a missed email.
- **Odds** are cached Tuesday before the email goes out.
- **Results** land within about **one hour of games**. **MNF completion** feeds **Tuesday morning** standings processing. Participants then see the Tuesday update.
- **Pick privacy** holds until the Tuesday reveal. Admins are the exception, as in section 3.
- Password-reset mail is not a committed flow (deferred).

## 6. Realtime, offline, or latency constraints that affect UI states

- **No WebSockets and no realtime sync for MVP.** **Manual refresh is acceptable.**
- “Real-time validation” on picks means the server checks the pick as it is submitted. It does not mean a live shared board.
- Because odds are **static for the week**, the pick UI does not need a live odds feed after Tuesday’s snapshot.
- While odds are missing, the product **degrades gracefully** and an admin can correct them. The document does not specify the empty or stale odds screen.
- Deadline and window-open instants are **server-authoritative**. The UI may show a **countdown**, but the client clock and the client timezone do not open or close the window.
- Loading and submit states are required (`loading` UI, Skeleton or linear progress, `isLoading`, `isSubmitting`).
- The document does not define an offline mode.

## 7. Anything already decided about a new season or league renewal

**League renewal is not modeled.** The word “renewal” does not appear. There is no screen, route, status, or data concept for renewing a league, inviting last season’s members forward, or rolling a league into a new season.

What *is* decided about a season:

- A league has a **Season**. The season is **18 weeks**.
- **`first NFL competition week`** (1–18, default 1) lives on **`League` or `Season`**. Eligibility and scoring windows follow it, so a league may **start mid-season**.
- The first competition week’s pick window opens at **`firstKickoff − 7 days`** rather than at Tuesday 00:00 `America/New_York`.
- **`seasonYear`** is the name used for the season-year query param (example value 2026).
- **Pre-season preview** of Week 1 (or a configured preview week) is supported before the pick window opens.
- **Rehearsal leagues** are a separate league kind, not a new-season flow.
- Admin **CSV export** is the season data escape hatch (full league snapshot).
- Schema work is expected to include seasons alongside leagues, memberships, weeks, and picks. No fields for renewal are named.

## 8. Boundaries: what the architecture says the product will not do

- **No live scores** for MVP (called out as a later enhancement).
- **No realtime / WebSockets.** Manual refresh stands in.
- **No in-app prize money or payments.**
- **No enterprise SSO.** Social login is not part of MVP.
- **No paid identity vendor** in the plan.
- **No Thursday pick deadline**, and **no rule that the pick window opens at kickoff**.
- **No client-timezone enforcement** of deadlines, and **no opponent picks** sent to non-admin clients before the Tuesday reveal.
- **No NFL or other provider API keys** in the browser. Weather and odds are server-side; the weather chip is omitted rather than shown wrong when a forecast is unavailable.
- **Advanced analytics**, a **configurable rule engine**, and **multi-league admin UX at scale** are future enhancements, not this product.
- A public versioned API and a generic in-app event bus are out of scope; neither is a user-facing surface.
