# PRD extract — Pick Six (league renewal UX pass)

Source: `_bmad-output/planning-artifacts/prd.md` only.  
Document title: "Product Requirements Document - pick-six". Author: Kyle. Date: 2026-01-05. `project_name: pick-six`. Completion date in frontmatter: 2026-01-09. Supplementary section added "during solutioning (2026)".

Facts below are only what that file states. No design proposals.

---

## 1. Product, who it is for, stakes

**Product name (verbatim):** "Pick Six". Frontmatter project name: `pick-six`.

**What it is:** "a web application that automates the complete lifecycle of custom NFL pick'em league operations, transforming manual spreadsheet-based management into an integrated, automated platform."

**Who:** "league administrators who are burning out from unsustainable weekly manual work" and "participants navigating fragmented workflows across multiple tools." "The application serves approximately 14 league participants." MVP "serves a single private league" of a "functioning league that has operated for 5+ seasons." Journey narrative names that league "Gridiron Gladiators" (14 participants; admin has run it "for 7 years"; "college friends").

**Classification (verbatim labels):**

- "Technical Type: Web Application (SPA)"
- "Domain: General (Sports/Gaming)"
- "Complexity: Medium"
- "Project Context: Greenfield - new project"

**Stakes, as stated (the words hobby / internal / consumer / regulated are not used):**

- "While the domain (fantasy sports leagues) is well-understood and not subject to heavy regulation like healthcare or fintech…"
- Private, authentication-required. "No SEO requirements—application is private."
- "Prove reliability over a full season with real stakes."
- "Payment processing" / "Prize logistics handled externally, explicit non-goal."
- Primary admin outcome: weekly time "from hours to less than 15 minutes." Participant outcome: "90%+ pick submission rates" across an "18-week NFL season."
- Phase 1 window named: "September 2026 - January 2027."

**Market contrast named:** "existing fantasy football platforms (ESPN, Yahoo)" cannot support this league's custom rules.

---

## 2. Primary users and jobs

**Roles used in the PRD (verbatim):** "league administrators", "League admins", "Admin", "participants", "full league member". The word "commissioner" does not appear.

Admin "participates as full league member with own picks and points."

**Named journeys (verbatim titles):**

1. "Journey 1: Mike's Liberation - The Tuesday Night That Changed Everything" — admin weekly operations. Later summary label: "Mike's Liberation - Admin Weekly Operations" / "Admin Weekly Operations".
2. "Journey 2: Sarah's Strategy Session - The Die-Hard Engaged Participant" — later: "Sarah's Strategy - Die-Hard Engaged Participant" / "Die-Hard Engaged Participant".
3. "Journey 3: Tom's Quick Pick - The Casual Consistent Participant" — later: "Tom's Quick Pick - Casual Consistent Participant" / "Casual Consistent Participant".
4. "Journey 4: Jessica's Rescue - The Inconsistent Participant" — later: "Jessica's Rescue - Inconsistent Participant" / "Inconsistent Participant".
5. "Journey 5: Mike's Emergency Override - The Admin Safety Net" — later: "Mike's Emergency Override - Admin Safety Net" / "Admin Emergency Override".

**Other named person in Journey 5:** "Dave" / audit text "Dave Thompson" (participant needing an override). Not given his own journey.

**Jobs stated:**

- **Admin:** pre-season league setup and email invites; verify Tuesday automation (emails, jailed team, standings); monitor who has submitted; override/submit picks for any participant including post-deadline; verify jailed-team calculation; export CSV; view audit trail. Success frame: transition from "doing" to "monitoring". Aha: "First Tuesday when the weekly reminder email goes out automatically and the admin realizes they did nothing."
- **Die-hard participant (Sarah):** study odds, standings, and season-long used teams in one place; change pick many times before deadline; optionally pick against the jailed team for 2 points.
- **Casual participant (Tom):** "view standings → see matchups → select → submit" in about 90 seconds, including from a phone.
- **Inconsistent participant (Jessica):** act on reminder emails with direct links; confirm pick status immediately on login; complete a pick in about 60 seconds on mobile.
- **Admin safety net:** submit or correct another participant's pick under the same validation rules, with a logged audit trail.

Participant success frame: "guided, frictionless workflow" from "email notification → login → informed pick selection → submission". "Complete pick workflow in under 5 minutes." "Zero email-based pick submissions (100% through app)."

---

## 3. Form factor, platforms, UI system

- "Single Page Application (SPA)" on "Next.js" and "React". "Client-side routing." "Server-side capabilities for API routes, authentication, and data operations."
- "targeting modern web browsers with full responsive mobile support."
- "Mobile-first responsive design." "Full feature parity between desktop and mobile." "All admin and participant functionality available on mobile browsers."
- "Focus on mobile browser experience rather than native app wrappers."
- "Native mobile applications" are out of MVP ("Responsive web sufficient" / "Responsive web browser experience sufficient for MVP"). Native iOS/Android is "Years 3+".
- **Breakpoints stated:** Mobile 320–767px ("primary design target for participants"); Tablet 768–1023px ("secondary consideration"); Desktop 1024px+ ("admin dashboard optimized for this range").
- **Browsers:** latest stable Chrome/Chromium, Firefox, Safari (macOS and iOS), Edge. Mobile: "iOS Safari: Latest 2 major versions"; "Chrome Mobile (Android): Latest stable". Not supported: "Internet Explorer (any version)"; "Legacy browser versions (>2 years old)".
- **UI system:** not chosen. "CSS approach TBD during architecture phase (Tailwind, CSS Modules, styled-components, or MUI components per user preference)." "TypeScript consideration TBD during implementation planning."
- "Component-based UI with clear separation of concerns (admin vs. participant views)."
- "No offline data persistence required—all operations require network connectivity."
- "Manual page refresh acceptable for all data updates." "No automatic polling or real-time websocket connections required."
- Performance targets that constrain feel: initial load <3s; SPA navigation <1s; TTI <4s; pick selection feedback <200ms; "Focus on 'feels fast'." Mobile pick workflow "60-90 seconds". Touch targets "≥44px" (design section); NFR8 "Touch interactions must respond within 100 milliseconds."

---

## 4. Information architecture or named surfaces

No sitemap or navigation tree is specified. Named surfaces and UI elements:

**League admin**

- "League creation UI" — "League admins can create new leagues with unique names and configurations" (FR1). "League admins can view list of all leagues they administer" (FR4). "League admins can access league settings and configuration details" (FR5).
- "Admin monitoring dashboard" — pick submission status for all participants (submitted vs not).
- "Admin verification interface" for weekly jailed team calculation (and tie-breaker if needed) (FR34).
- "Admin Override" — Journey 5: click "Admin Override", select participant from a dropdown, load that participant's pick view (teams already used, jailed team), submit on their behalf. Audit example: "Admin submitted pick for Dave Thompson - Green Bay Packers - 7:48 PM."
- "CSV export" of complete league state (participants, week-by-week picks, point totals).
- League delete: "available from league settings or options", "protected by deliberate confirmation", "permanently delete", "Irreversible delete with high-friction UX" (FR61; Story 2.8). Distinct from test/rehearsal league cleanup (Epic 8.7).

**Participant**

- Signup from "admin invitation links"; login; "Logout functionality available in user menu."
- Pick interface: current week's NFL matchups with moneyline odds and point spreads; previously picked teams "grayed out"; jailed team "clearly marked"; pick preview; submit; modify until deadline; "Clear deadline countdown display."
- Confirmation copy quoted in journeys/requirements: "Pick submitted successfully. Dallas Cowboys, 1 point." Status banner: "Your pick is submitted: [Team Name]" and journey example "Your Week 7 pick is submitted: Los Angeles Chargers." "green confirmation"; "green banner at the top."
- "Live leaderboard" of points and rankings. Updated after Monday Night Football; "displays updated standings every Tuesday after MNF processing." During the week, picks stay hidden from other participants; "No real-time pick submission counts or leaderboard during the week." After "Tuesday standings reveal", "all picks visible to all participants."
- "Personal pick history (all weeks, teams selected, outcomes)." Journey 2: "a sidebar showing which teams she's already picked this season."
- "League rules reference page" for "all scoring rules, jailed team mechanics, tie-breaker logic, deadline policies, and game rules" (FR7). "accessible to all participants and admin at any time."
- "Participants can view league information including name, season, and participant roster" (FR6).
- Before the pick window opens, "the week renders as read-only preview" (FR26a). Supplementary: "Pre-season Week 1 preview" with "clear 'preview / not pickable'" until the window-open instant.
- "Team logos": "Real NFL team images for `TeamLogo`"; "fallback to abbreviation" (supplementary, Epic 3 Story 3.8).

**Email (not in-app, but a named entry surface)**

- Tuesday 6:00 PM reminder: standings, jailed team, pick link. Journey 1 phone message: "Weekly reminder emails sent successfully to all Gridiron Gladiators participants."
- Mid-week reminder for people who have not picked (Wednesday evening in journeys; FR37 anchors it ~48 hours before lock, not a fixed weekday).
- Final reminder within the last 12 hours before lock. Journey 4 example: "Final reminder: 1 hour until Week 7 deadline." Journey 4 mid-week example: "Reminder: You haven't made your Week 7 pick yet. Deadline is Thursday at 8:10 PM."
- "All emails include direct authentication links" / "direct links from all emails to authenticated pick submission interface." "Mobile-friendly email templates with clear CTAs."
- "Basic meta tags for browser tab display and social sharing of login page."

**Desktop vs mobile, as stated**

- Desktop: "richer data visualization" on the admin dashboard; "Multi-column layouts for standings and pick history"; "Hover states and tooltips."
- Mobile: "Simplified navigation for small screens"; pick UI aimed at 60–90 second completion.

**Post-MVP surfaces named but not in MVP:** "Multi-League Admin Dashboard"; "Personal performance dashboards"; "Enhanced leaderboard visualizations"; "Public landing page" / "Public League Discovery"; "Historical Archives" views of previous seasons.

---

## 5. Seasons, leagues, membership, invites, rollover, renewal, commissioners, end-of-season

**"Rollover" does not appear. "Commissioner" does not appear.**

**Season shape**

- "18-week NFL regular season." "Full NFL regular season schedule data (18 weeks)."
- "Season-long" state: all picks, outcomes, point totals. Rule: "each team can be picked only once per participant" for the season.
- Weekly cycle: "Tuesday emails → deadline enforcement → scoring → repeat" (FR60).
- Pick window (FR26a): opens only when "the league is marked ready for the season", schedule data exists, and the week is inside "the league's competition window." Open instant is "Tuesday 00:00 ET" of that game week, except the league's **first** competition week, which "opens 7 days before that week's first kickoff." Before open: read-only preview.
- Deadline (FR26): "5 minutes before the first scheduled kickoff of that NFL week", UTC from the real schedule, not tied to a weekday. "2026 Weeks 1 and 12" may open Wednesday; "2026 Week 18" may open Sunday. "No pick may be created or modified once any game of that week has started."
- Jailed team: "team with worst odds/biggest favorite" that week. Tie-breakers: largest point spread, then "random selection with logged seed." Anti-jailed: 2 points instead of 1. Standard win: 1 point.
- "Admin sets **first competition week** (1–18); weeks before it are out of scope for picks/scoring for that league" (supplementary, Epic 2 Story 2.7).
- Odds snapshot: fetched and cached "Tuesday before 6:00 PM" and "remains static for that week."
- Leaderboard update: after Monday Night Football; "by 6:00 AM Tuesday" (NFR36). Journey 2: participants "wait until Tuesday to see the updated standings."

**Calendar named**

- MVP completion target "May 2026"; pre-season testing "Summer 2026"; production launch "September 2026"; success evaluation "January 2027 (post-season)."
- "End of Season Success Signals (Week 18)": complete season, no scoring disputes, time/stress relief, preference for the new system, "Crown season winner with complete, auditable historical data."
- "Post-Season Ultimate Success Signal: Admin commits to renewing league for subsequent season using Pick Six" and "≥90% of participants plan to return for Season 2."
- "Phase 2: Ultimate Validation - Admin Renewal (Post-Season 1)": "the league administrator's decision to renew the league for a subsequent season using Pick Six." This is a success metric, not a specified screen.
- "Planned maintenance must not occur during critical periods (Tuesday 5-7pm, Thursday 7-9pm)." "Updates must be deployable during off-season or between games without data loss" (NFR51).

**League and membership (MVP, as specified)**

- Create league with "unique names and configurations" (FR1). Later MVP list also says "League creation UI supporting multiple concurrent leagues (multi-tenancy from day 1)" and "Database supporting multi-league architecture."
- Earlier MVP exclusion says the opposite: "**Multi-league support** - Focus on proving single-league value first." Both sentences are in the PRD.
- "Email-based invitation system" / "invite participants to leagues via email with signup links" (FR2). "New users can create accounts via invitation signup links" (FR8).
- "initialize leagues for pre-season preparation before NFL season starts" (FR3).
- Roster size: "up to ~14 participants."
- Admin is a playing member (FR13).
- "Participants can view league information including name, season, and participant roster" (FR6).
- No MVP requirement to remove, replace, or mark a participant inactive. Those appear only under post-MVP roster management.
- "League admins can permanently delete a league" (FR61): removes the league and dependent data; from "league settings or options"; "deliberate confirmation"; "cannot be completed accidentally." Supplementary: "Irreversible delete with high-friction UX."
- "Rehearsal / test leagues": "League-level test flag; simulated weeks, fixture odds, admin-driven advancement; optional email policy; **delete league** cleanup" (Epic 8).

**End of season / Season 2, as specified**

- Week 18 success includes crowning a winner and keeping "complete, auditable historical data." No end-of-season screen, archive browser, or "season over" state is specified for MVP.
- MVP exclusion (Product Scope): "**League renewal workflow** - Will handle manually for Season 2 transition if needed."
- MVP exclusion (Project Scoping, later): "**League renewal workflow** - Admin will create new league via UI for Season 2 (manual roster transfer)."
- Scope rationale: "Manual league creation for Season 2 via UI is acceptable trade-off. Automated renewal nice-to-have but not essential for proving core value."
- Growth / "Season 2 Enhancements (Year 2 Priority)" and "Phase 2: Season 2 Enhancements (Year 2)", after "successful first season completion and admin renewal commitment":
  - "**League Renewal Workflow:** Year-over-year league continuation with roster management"
  - "**Renew League for New Season**" workflow / feature "automating roster and settings transfer"
  - "Remove/replace participants between seasons"
  - "Carry forward league settings with option to adjust" / "with option to adjust rules"
  - "Archive previous season data while initializing new season"
  - "Historical season comparison and navigation" (Phase 2 list)
  - "**Roster Management:**" "Invite new participants to replace departing members"; "Participant status management (active/inactive)"; "Historical participation tracking across seasons"
  - "**Historical Archives:**" "View previous season standings and results"; "Compare participant performance across seasons"; "Complete historical pick records"
- Rules in MVP are "Hardcoded" to the current league. "Configurable rule engine" is post-MVP, so "option to adjust rules" is not an MVP control.
- No functional requirement (FR1–FR61) describes renewing, archiving, or rolling a league into a new season. Season FRs are only: FR58 18-week tracking, FR59 season-long state, FR60 weekly cycle orchestration.

---

## 6. Voice, brand, or experience principles a new feature must inherit

No brand voice, tone guide, or named design-principle list is in the PRD. Stated experience qualities:

- Admin value is automation that is "Working Invisibly" and a shift from "doing" to "monitoring."
- Participant value is a "guided, frictionless workflow" and a "Single Destination Experience" (odds, standings, history, submission "in one place").
- "Simple, intuitive UX requiring minimal NFL knowledge or strategic analysis" (casual participant).
- "Real-time Validation" and "Immediate feedback" before submission. Same validation applies during admin override.
- Prominent, specific confirmation of what was submitted (team name and point value). "green banner" / "green confirmation" in journeys.
- Trust: "nothing falls through the cracks"; "complete transparency" after Tuesday reveal; "Complete audit trail"; "maintains trust." Admin CSV export is the "fail-safe" / "escape hatch."
- "Clear communication of benefits" and a "try it for one season" positioning are named as a market-risk mitigation, not as UI copy.
- Quoted user-success line: "I can't imagine going back to the old way."
- Visual rules already fixed for picks: previously picked teams "grayed out, unavailable"; jailed team "clearly marked" / "Visual indication"; pick-against-jailed called out as a "2-point bonus."
- Private-league tone in accessibility rationale: "technically comfortable" participants; basic accessibility, not a public-product conformance bar.

Custom rules the product is built around: "jailed team mechanics, anti-jailed bonuses, season-long unique team enforcement, and flexible deadline extensions." MVP deadline is "5 minutes before the first scheduled kickoff of that NFL week." "Adjustable Deadlines" are listed under post-MVP "Customization & Flexibility (Years 2-3)."

---

## 7. Constraints that affect UX

**Auth**

- "Email-based signup from admin invitation links."
- "Password-based authentication (password requirements TBD during implementation)."
- "Users can log in with email and password" (FR9). "30-day 'remember me' by default." "Optional 'remember me' enabled by default." HTTP-only secure cookies. "Automatic session refresh on active use." "Graceful session expiration handling (redirect to login with return URL)."
- Logout in the "user menu."
- "HTTPS required." Passwords "hashed and salted." CSRF on state-changing operations. "Failed login attempts must be rate-limited" (NFR12).
- Supplementary: "forgot-password" is under "Pre-season polish & launch hardening" (Epic 9), not in the numbered FR list.
- Email CTAs are "direct authentication links" to the pick interface.

**Who can see what**

- Participants cannot see others' picks until "Tuesday standings reveal."
- "Admin can see who submitted anytime; which team only after that week's pick deadline" (also FR49).
- Admin override "restricted to authenticated league administrators only" (NFR16). Overrides are logged (FR32, FR33).

**Notifications**

- Email only for MVP. Three reminder classes: Tuesday 6:00 PM to everyone; mid-week only if pick outstanding (~48 hours before lock); final only if outstanding (last 12 hours before lock). "no reminder is sent after the deadline has passed." "Reminders are never tied to a fixed weekday" (FR37–FR38). Journeys still narrate Tuesday 6:00 PM, Wednesday evening, and a Thursday-anchored final hour. Both wordings are in the file.
- "Advanced notifications - Push notifications, SMS, custom notification preferences" are out of MVP.
- "In-app messaging, trash talk, activity feeds beyond email" are out of MVP. Journey 3 mentions a "group chat" as outside the product ("maybe talk some trash in the group chat").

**Mobile**

- Mobile-first; participant primary target is 320–767px; admin dashboard "optimized" for 1024px+.
- Feature parity, including admin functions, on mobile browsers.
- 60–90 second pick path; tap targets ≥44px; simplified small-screen navigation.

**Accessibility**

- "Accessibility Level: Basic (WCAG 2.1 Level A Target)." NFRs 37–44: keyboard access for all interactive elements, 4.5:1 contrast, associated form labels, visible focus, semantic headings and landmarks, basic ARIA on key controls, errors and success announced, logical tab order through pick submission.
- "Not Required in MVP": "Full screen reader optimization"; "ARIA live regions for dynamic updates"; "Advanced keyboard shortcuts"; "High contrast mode or theme customization."
- "Advanced accessibility" / "full AA/AAA conformance" is explicitly out of MVP.

**Data and refresh**

- No live odds refresh after the Tuesday snapshot. "Live NFL game score updates" are "explicitly post-MVP and should not influence current architecture decisions."
- Picks and history "must be preserved without loss throughout season" (NFR25).
- Scoring and jailed-team identification must be "100% accurate" / "zero errors."

**Delete**

- League delete is permanent, from settings/options, and must not be accidental (FR61). Supplementary calls the UX "high-friction" and "Irreversible."

---

## 8. Explicit non-goals

**Labeled non-goal:** "Payment processing - Prize logistics handled externally, explicit non-goal" (stated twice).

**"Explicitly Out of MVP Scope"** appears twice. Union of those lists:

- "League renewal workflow"
- "Multi-league support" (first list only — later contradicted by day-1 multi-tenancy; see §5)
- "Configurable rule engine" (rules hardcoded)
- "Advanced analytics" (historical analysis, trends, consistency, streaks)
- "Native mobile applications"
- "Social features" (in-app messaging, trash talk, activity feeds beyond email)
- "Advanced notifications" (push, SMS, custom preferences)
- "Payment processing"
- "Public league discovery" (second list)
- "Live game score updates" (second list)
- "SEO optimization" (second list)
- "Advanced accessibility" beyond WCAG 2.1 Level A (second list)

**Also explicitly not supported / not required**

- Internet Explorer; browsers ">2 years old."
- Offline use; websockets/polling; client-side odds refresh.
- Full screen reader optimization, ARIA live regions, keyboard shortcuts, high-contrast theme.
- SEO / crawlable authenticated routes. "No server-side rendering (SSR) required for authenticated pages."

**Scope rationale on renewal (verbatim):** "League Renewal Workflow: Manual league creation for Season 2 via UI is acceptable trade-off. Automated renewal nice-to-have but not essential for proving core value."

Post-MVP items are deferred, not banned: renewal workflow, roster remove/replace, archives, configurable rules, multi-league admin dashboard, analytics, push/SMS, social, public discovery, native apps. They are sequenced after "first season completion and admin renewal commitment," then Years 2–3 and Years 3+.

---

## 9. Is league renewal in scope, deferred, or absent?

**Deferred. Not in the MVP. Specified only as a post-MVP / Year 2 feature. Absent from the functional requirements.**

The PRD uses "renew" for two different things:

1. A **business success signal** — the admin chooses to run another season on Pick Six. Not a workflow.
2. A **product workflow** — "League renewal workflow" / "Renew League for New Season" — excluded from MVP and listed under Season 2 / Phase 2.

**In-scope workaround the PRD names for Season 2:** admin "will create new league via UI" and do "manual roster transfer." No steps for that transfer are specified.

### Quotes — success metric (not a feature)

- "Phase 2: Ultimate Validation - Admin Renewal (Post-Season 1)" — "The ultimate business success indicator is the league administrator's decision to renew the league for a subsequent season using Pick Six."
- "Post-Season Ultimate Success Signal:" — "Admin commits to renewing league for subsequent season using Pick Six"
- "Earn admin commitment to Season 2 renewal"
- "Admin commits to using platform for subsequent season" (MVP success criteria)

### Quotes — explicitly out of MVP (two wordings)

- Product Scope: "**League renewal workflow** - Will handle manually for Season 2 transition if needed"
- Project Scoping: "**League renewal workflow** - Admin will create new league via UI for Season 2 (manual roster transfer)"
- "2. **League Renewal Workflow:** Manual league creation for Season 2 via UI is acceptable trade-off. Automated renewal nice-to-have but not essential for proving core value."

### Quotes — deferred specification (Growth Features and Phase 2)

- "Features to consider after successful first season completion and admin renewal commitment:"
- "**League Renewal Workflow:** Year-over-year league continuation with roster management"
- ""Renew League for New Season" workflow"
- "Remove/replace participants between seasons"
- "Carry forward league settings with option to adjust"
- "Archive previous season data while initializing new season"
- Phase 2 heading: "**Enhanced League Renewal Workflow:**"
- ""Renew League for New Season" feature automating roster and settings transfer"
- "Participant roster management (remove/replace members between seasons)"
- "Carry forward league settings with option to adjust rules"
- "Archive previous season data while initializing new season"
- "Historical season comparison and navigation"

### Absent

- No FR for renewal, archive, roster remove/replace, participant active/inactive, or season-over-season history.
- No screen list, steps, copy, or acceptance criteria for "Renew League for New Season" in this PRD. The supplementary epics table does not mention league renewal. It points implementers at `epics.md` for other themes only.
- "Rollover" and "commissioner" do not appear.
- No end-of-season UI is specified beyond Week 18 success signals and "Crown season winner with complete, auditable historical data."
