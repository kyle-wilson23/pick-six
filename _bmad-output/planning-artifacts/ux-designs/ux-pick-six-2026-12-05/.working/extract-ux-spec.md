# Experience contract extract — pick-six UX specification

Source: `_bmad-output/planning-artifacts/ux-design-specification.md` (Author: Kyle, Date: 2026-02-16). Extract only. Source unchanged. Nothing below is a redesign. Where the spec names a thing two ways, both strings are quoted.

The spec calls the operator **League Administrator** / **admin** (persona "Mike"). It does not use the word "commissioner."

---

## 1. Form factor and UI system

- **Responsive web application (Next.js/React).** "Zero native mobile application components in the MVP scope." No offline. No push notifications.
- **UI system: Material-UI (MUI).** Theme tokens for color, type, spacing, radius, shadows, breakpoints. Custom pieces built from MUI `Box`, `Paper`, `Typography`, and `styled()`. "No hardcoded values."
- **Browsers:** latest stable Chrome/Chromium, Firefox, Safari (macOS and iOS), Edge. Excludes Internet Explorer and browsers older than 2 years.
- **Full device parity.** "Identical functionality and information density on mobile and desktop." Mobile-first layout, desktop is a layout enhancement only. "Check desktop for full experience" is called a failure.
- **Input:** touch and mouse/keyboard are both first-class. Touch targets "44px minimum." Hover must have a touch equivalent.
- **Breakpoints (two only):** Mobile `0 - 767px` (MUI `xs`, `sm`); Desktop `768px+` (MUI `md`, `lg`, `xl`). An earlier sketch also named Tablet `768px-1023px` and Desktop `1024px+`. The Responsive Design section is the functional rule: bottom tabs below 768px, top tabs at 768px+. "Never both visible simultaneously."
- **Sessions:** "Rolling 30-Day Activity-Based Timeout." Active users stay signed in. Re-auth only after 30+ days inactive or explicit logout. Login is meant to feel like "once per season" / "once at season start."
- **Email** is "the critical engagement mechanism" (Tuesday reminder, mid-week reminder, deadline alerts) with deep links into the app.

## 2. Visual identity already decided

**Posture:** "Premium Dark Mode Sports Experience." Permanent dark mode. "No default blue/pink."

**Color tokens**

| Token | Value | Reserved for |
|---|---|---|
| `background.default` | `#121212` | Page canvas |
| `background.paper` | `#1E1E1E` | Cards, elevated containers |
| `background.elevated` | `#2A2A2A` | Hover, selected cards, modal backgrounds |
| `background.overlay` | `#333333` | Tooltips, menus, popovers |
| `primary.main` / `success.main` | `#2ECC71` | Primary actions, active tabs, links, confirmations |
| `primary.light` / `success.light` | `#58D68D` | Hover / success banner fill (with opacity) |
| `primary.dark` | `#27AE60` | Pressed |
| `primary.contrast` | `#FFFFFF` | Text on primary buttons |
| `warning.main` | `#F5A623` | Deadline urgency, jailed team |
| `warning.light` | `#F7C258` | Warning banner backgrounds |
| `error.main` | `#EF5350` | Validation errors, incorrect picks, destructive |
| `error.light` | `#EF9A9A` | Error banner backgrounds |
| `info.main` | `#42A5F5` | Tooltips, help, locked-pick banner |
| `accent.gold` | `#FFD700` | Anti-jailed bonus only |
| `accent.goldLight` | `#FFE44D` | Gold hover |
| `accent.goldDark` | `#E5C100` | Gold pressed |
| `text.primary` | `rgba(255,255,255,0.87)` | Headings, team names |
| `text.secondary` | `rgba(255,255,255,0.60)` | Labels, metadata |
| `text.disabled` | `rgba(255,255,255,0.38)` | Disabled, unavailable teams |
| `text.hint` | `rgba(255,255,255,0.30)` | Placeholders |

`accent.gold` is "reserved exclusively for the anti-jailed bonus opportunity."

**Type:** "Inter serves as the sole typeface." Weights in use: 400 Regular, 500 Medium, 600 Semi-Bold, 700 Bold. Numbers use `font-variant-numeric: tabular-nums`. An earlier implementation sketch mentioned a secondary body font and a monospace stats font; the Visual Design Foundation replaces that with Inter plus tabular numbers. Scale (mobile / desktop): `h1` 28/36 Bold, `h2` 24/30 Bold, `h3` 20/24 Semi-Bold, `h4` 18/20, `h5` 16/18, `h6` 14/16, `body1` 16, `body2` 14, `caption` 12, `overline` 11/12 Semi-Bold, `button` 14 Semi-Bold.

**Shape:** `shape.borderRadius.sm` 8px (chips, badges, tags, tooltips); `.md` 12px (status banner); `.lg` 16px (cards, buttons, inputs, modals — "the dominant border radius"); `.xl` 24px "Reserved for future use."

**Spacing:** 4px base grid. Named steps: `spacing(0.5)` 2px through `spacing(16)` 64px. Layout: mobile content 100% with 16px horizontal padding, card gap 12px; tablet max 720px centered; desktop max 960px centered, card gap 20px. Bottom nav height 56px. Buttons and inputs 48px tall. Matchup card minimum height 72px.

**Elevation:** No numeric elevation scale and no shadow token values. Surfaces stack `#121212` → `#1E1E1E` → `#2A2A2A`. Matchup cards: "Subtle shadow or 1px border (`#2A2A2A`)." Modal overlay: `#000000` at 50%. Hover moves a card to `background.elevated`. Selected card: 2px `primary.main` border.

**Landing:** charcoal canvas, football photo, overlay `linear-gradient(to bottom, rgba(18,18,18,0.3), rgba(18,18,18,0.95))`. CTAs quoted as "Join Your League" / "Make Your Pick". App wordmark: "PICK SIX" in `primary.main`.

## 3. Information architecture

**Participant surfaces (persistent tabs).** Spec uses two label sets. Do not collapse them.

- Early / "Adopt Directly": "Current Week" | "Standings" | "History" | "Rules/Help" | "Admin" (admin only).
- `DesktopAppBar` and mobile tab bar: "This Week" | "Standings" | "History" | "Rules" | "Admin".

Reach: always-visible tab bar. Mobile = bottom tabs (4 participant, 5 if admin). Desktop = text-only tabs inside `DesktopAppBar` (logo left, "user name + avatar circle" right). Core tabs are never behind a hamburger. Drawer / hamburger is only for "truly secondary functions (account settings, logout)" and "settings, logout."

**What each surface is for**

- **Current Week / This Week:** default pick surface. Matchups, odds, weather, submission.
- **Standings:** "Current leaderboard, updated after Tuesday reveals."
- **History:** "Personal pick history, season performance tracking."
- **Rules/Help** (also "Rules"): "Dedicated Rules/Help page" outside the pick workflow. Jailed team, anti-jailed bonuses, tie-breaker logic, deadline policies, scoring rules.
- **Admin:** extra tab "only for league administrators." Monitoring, not a separate portal. Participant UI must not be "polluted" by admin tools.

**Entry and landing**

- Email deep links "route directly to relevant interfaces (pick submission, standings view, admin dashboard)."
- Context preservation: "During active week (Tuesday-Thursday): Land on Current Week." "After Tuesday reveal: Land on Standings."
- Tab switch updates the URL "for deep linking and back button support." "Instant content swap (no page reload, no transition animation)."
- "league home" is named once, as an example of where mid-season start copy appears ("e.g. league home, rules"). No layout is specified.
- **Landing page** exists (hero + CTA). Not a tab.
- **Signup** is a flow, not a tab. Invited users see "league name, current standings snapshot, rules summary" before account creation.
- **League settings or league options:** named as the home of permanent delete and "other league admin options" (same surface as settings / configuration — FR5). The spec does not list the rest of that surface. "Admin Forms (Email Composer, Settings)" treats Settings as a form context, not a drawn screen.

**Hierarchy on the pick surface (above the fold, in order on mobile):** `PickStatusBanner` → `DeadlineCountdown` → `JailedTeamCallout` → matchup list. Desktop: banner inline with the page title (max-width 400px, right-aligned); countdown and jailed callout share one row.

**Depth**

- Primary, always visible: pick status, deadline, jailed team, this week's matchups with odds.
- One tap: matchup detail overlay (weather, spread, context). Optional. Casual users must be able to pick without opening it.
- Two taps: full history archives, rules, admin audit trails.

**Admin dashboard layout:** mobile stacked; desktop 2-column — `AdminSubmissionCard` list left, `AdminEmailComposer` right.

## 4. Voice and tone rules

No voice, tone, or microcopy chapter. Rules that are stated:

- "Clarity over cleverness." "Ambiguity breeds anxiety."
- "Prefer obvious over subtle, clarity over sophistication."
- "Celebration Over Transaction." Success uses "positive language" and "accomplishment language." Quoted success line: "Pick submitted successfully!"
- Errors: "Informed, Not Confused." "Clear error messages explaining what happened and why" plus "specific next steps." Quoted: "Your pick wasn't submitted because the deadline passed. Contact admin for assistance." "Supported, Not Abandoned."
- "No-Tutorial Intuitiveness." "Contextual in-line explanations." No onboarding flow.
- Form labels sit above fields, "never placeholder-only."
- Do not confuse rehearsal or preview with a real season: "clear **preview** labeling"; test leagues "must be visually distinct (banner/chip)."
- Mid-season start copy "should make that explicit": competition and pick history start at Week **N**; earlier NFL weeks "are not part of this league."
- Destructive controls "clearly labeled so it is not confused with secondary actions."
- One quoted emotional line is not a feature: pride "drives advocacy and seasonal renewal commitment."

**Quoted UI strings already fixed**

- "Your pick is submitted: **{Team}**"
- "Your pick is locked in: **{Team}**"
- "Deadline passed"
- "Jailed team cannot be chosen"
- "Biggest favorite this week. Cannot be selected directly."
- "Make your pick for Week {X}"
- "Standings will appear after Week 1 results"
- "Your pick history will appear here after your first submission"
- "All participants have submitted picks this week"
- "Unable to load data. Check your connection." / action "Retry"
- "Submit Pick: {Team Name}"
- "Preview Email" / "Send Now"
- "SUBMITTED" / "PENDING" / "No pick submitted yet" / "Picked: {Team}"
- Tags: "JAILED", "PICKED WK X" / "WK X", "2 PTS" / "2 POINTS"
- Delete confirm: user must type the exact word `delete` (lowercase). Confirm stays disabled until then. "Do not enable confirm on a single unchecked checkbox alone."
- Link pattern: "Already have an account? Log in"
- `aria-label="Pick submitted"`

## 5. Component and interaction patterns a new flow must reuse

**MUI, use directly:** `Tabs`, `BottomNavigation`, `AppBar`, `Drawer`, `Grid`, `Stack`, `Container`, `Box`, `Paper`, `Button`, `TextField`, `Select`, `Checkbox`, `Radio`, `Alert`, `Snackbar`, `Dialog`, `Tooltip`, `Table`, `Card`, `Chip`, `Badge`, `Typography`, `CircularProgress`, `LinearProgress`, `Skeleton`, `Divider`.

**Custom components (names verbatim):** `MatchupCard`, `PickStatusBanner`, `DeadlineCountdown`, `JailedTeamCallout`, `TeamLogo` (`sm` 24px, `md` 32px, `lg` 40px), `AdminSubmissionCard`, `AdminEmailComposer`, `WeatherBadge`, `StandingsTable`, `DesktopAppBar`.

Also named, not anatomized: "Jailed Team Indicator", "Admin Dashboard", "Anti-Jailed Bonus Option", "Admin Override Interface", "Email Configuration Editor", "Monitoring Dashboard", "Admin Role Indicator."

**Interactions**

- Primary path: "Email reminder → Authenticated app → Matchups visible → Team selection → Submit confirmation: 3-4 taps maximum." "Critical path must never require menu navigation."
- Pick change before the deadline: no confirmation. "Select different team, confirm update, see new pick status." Submit control copy is "Submit Pick: {Team Name}", disabled until a team is selected.
- Card tap is the pick input. `MatchupCard` is `role="radio"` inside `role="radiogroup"`. Arrow keys move; Enter/Space selects.
- Jailed team cannot be selected directly. Click opens an error popup. Anti-jailed is an explicit alternate (gold "2 PTS"), worth 2 points.
- Already-picked teams: grayed, "Already picked Week X" / "PICKED WK X", unselectable.
- Detail: mobile full-screen dialog, "slide up from bottom, swipe down to dismiss." Desktop centered modal. Keyboard ESC closes. Gestures always have a visible button equivalent.
- "Swipe left/right between tabs" and "Pull-to-refresh for standings updates" are enhancements, not the only path.
- State transitions: "200ms ease for hover/focus, 150ms for active." No auto-play. No decorative motion that slows the 60–90 second pick.
- "One per view maximum" primary button. Full-width on mobile; auto width, 200px minimum on desktop (submit button on the responsive table is "Right-aligned, 280px max-width"). Disabled buttons "stay visible with tooltip explaining why (never hidden)."
- Button variants: Primary (emerald fill, white text); Secondary (`background.paper`, 1px `background.overlay` border); Text (no fill, `primary.main`); Destructive (`error.main` fill, white text) for "Override pick, remove participant"; Disabled.
- Modals are for: matchup detail, "Admin override confirmation (destructive action)", "League creation setup steps." Modals are not for pick confirmation, ordinary errors, or navigation.
- Pre-deadline, admin must not see the participant's team. Post-deadline, admin sees team + timestamp.
- Admin verification the spec names: jailed-team calculation (odds, tie-breaker cascade), scoring breakdown, email delivery confirmations, "timestamped activity logs", "audit trails." Passive line shape: "Last action: Tuesday email sent to 14 participants at 6:00 PM."
- Admin powers named: configure Tuesday email before send; "Send Now"; submit a pick for a participant; modify a pick post-deadline; CSV export as "ultimate failsafe"; remove participant; permanent delete league.

## 6. State patterns

**Loading**

- First load: `Skeleton` "matching card/table shapes."
- Refresh (odds, standings): "Subtle inline loading indicator, existing content remains visible."
- Submit in flight: button spinner, disabled until response.

**Empty (quoted)**

| Context | Message | Action |
|---|---|---|
| No pick this week | "Make your pick for Week {X}" | Matchup list stays visible. `PickStatusBanner` "No Pick" state is "Not rendered." |
| No standings (pre-season) | "Standings will appear after Week 1 results" | None |
| No history | "Your pick history will appear here after your first submission" | None |
| Admin, everyone in | "All participants have submitted picks this week" | "celebration state" |
| Network | "Unable to load data. Check your connection." | "Retry" |

**Error**

- Jailed click: popup, 2 seconds, auto-dismiss, "Jailed team cannot be chosen."
- Field validation: inline under the field, `error.main` text + error icon. Text fields validate on blur; selection validates immediately.
- Network/system: full-width `Alert` at top of content with retry.
- After deadline: submit disabled + countdown reads "Deadline passed." Post-deadline cards are "non-interactive."
- Participant recovery path is "Contact admin," not a self-serve fix. Admin recovery is override + audit + CSV.

**Success**

- Pick submit or change: `PickStatusBanner` appears or updates. Persistent. "No Snackbar confirmation needed."
- Admin actions: `Snackbar` "4 seconds, auto-dismiss."
- Locked pick (post-deadline): info-blue banner, lock icon, "Your pick is locked in: **{Team}**."

**DeadlineCountdown urgency:** >48h `text.secondary` 14px/500; 24–48h and <24h `warning.main` 16px/600; <4h `error.main` 18px/700, "Pulsing animation optional"; passed = "Deadline passed."

**Day-of-week emphasis:** Tuesday = standings reveal; Thursday = deadline urgency. Not a separate surface.

## 7. Accessibility floor

**Target: "WCAG 2.1 Level A."** Spec explicitly declines Level AA/AAA for MVP. It still requires **4.5:1** contrast for text (table in spec; disabled text on `#121212` is the floor case at ~4.8:1). Error red `#EF5350` on `#121212` is listed as ~5:1, "Meets."

- Meaning is never color alone: color + text tag and/or icon + interaction. Jailed = amber border + "JAILED" + error popup. Picked = grayed logo + "PICKED WK 3" + tooltip. Success = green + checkmark + sentence. Anti-jailed = gold + "2 POINTS".
- Focus: "2px emerald green outline with 2px offset" (`primary.main`). Focus trapped in open modals. Escape returns focus to the trigger.
- Keyboard: Tab/Shift+Tab and Enter/Space on tabs; Arrow Up/Down between matchup cards; Enter/Space selects; Escape closes modals.
- Semantics: `nav`, `main`, `section`, `table`, `button`. ARIA labels on icon-only controls (lock, weather, team logos). `aria-live="polite"` on pick-status updates and countdown changes. `aria-disabled` on jailed and already-picked teams. `aria-checked` on the selected card.
- Pure black `#000000` is not the page background.
- Test bar named in spec: axe-core or similar; keyboard-only pass of the pick flow; VoiceOver on macOS/iOS Safari; color-independence check.

## 8. Key flows the spec actually describes

**Weekly pick (primary, including the admin as a participant).** Email or open app → context (standings, jailed team, matchups) → select team with live validation → submit → persistent banner. Success target: 60–90 seconds from email click to confirmation. Unlimited edits before the deadline (Thursday ~8:10 PM EST, or 5 minutes before the first game). After deadline, locked.

**Invite → first pick.** "Receiving email invitation from admin" → "Account creation (streamlined, minimal friction)" → first look at the pick UI with no tutorial → select → "unmistakable confirmation." During signup, show league name, standings snapshot, and rules summary before account creation. The spec does not specify invite-email layout, signup fields, or password rules.

**Admin monitoring (secondary).** See who has submitted, verify jailed team and scoring, review email delivery, override when needed. Goal: "know it worked" without "doing the work." First trust moment: "First Automated Tuesday Email."

**Tuesday email.** Admin can edit subject and body week to week (`AdminEmailComposer`: subject field, resizable body, "Preview Email", "Send Now"), then automation sends. Failure of this email is called catastrophic.

**League creation / pre-season setup.** Principle 9, quoted: "League Creation is the Foundation." "League creation and pre-season setup is the make-or-break foundational flow" and must be "bulletproof" before Week 1. "League creation setup steps" use modals. "League creation failure" is a named critical failure ("Setup process confusing or incomplete, preventing season start"). The spec does not list setup steps, fields, or screens.

**Adjacent setup rules that do exist**

- **Pre-season Week 1 preview:** before the pick window (example "July–August"), signed-in users can see NFL Week 1 matchups with odds and weather, "matching the in-season pick UI as closely as practical," with preview labeling, and pick actions "disable or hide" until competition is active.
- **Mid-season league start:** league may begin at NFL Week N. Copy on league home and rules must say history starts at Week N.
- **Test leagues:** visually distinct banner/chip. Deletion called out as Epic 8, not designed here.
- **Permanent delete:** from "league settings or league options." Red destructive button. Modal states irreversible consequences, shows the league name, requires typing `delete`.

**Season shape the spec assumes:** an 18-week run. "Get Week 1 right, earn trust for Weeks 2-18." "Remaining 17 weeks" after the first full cycle. Standings update after Tuesday reveals. Everyone's picks are visible after reveal. No season-end screen is specified.

## 9. What the spec is silent on

These words and flows are absent. Do not treat silence as permission to invent them inside this contract.

- No renewal, rollover, "new season," offseason, or archive flow.
- No carry-forward of members, settings, picks, standings, jailed history, or team-uniqueness into a later season.
- No season-end, champion, or wrap-up surface. "18-week season" is the horizon, not a closing experience.
- "Seasonal renewal commitment" is an emotion under admin Pride, not a screen or action.
- No commissioner tool for starting next year from this league. League creation is described only as first-time foundation.
- No invite variant for returning members. The only invite path is first-time: invitation → signup → first pick.
- No rules for what a completed league looks like after Week 18, or how "league settings or league options" behaves between seasons.
- League creation steps, settings fields (beyond delete and email composer), and the Admin Role Indicator's visual design are named and not specified.

## 10. Hard rules a later feature must not break

Experience principles, quoted by name:

1. "Pick Submission is Primary for Everyone"
2. "Validation Prevents Mistakes Before They Happen"
3. "Status Clarity Eliminates Anxiety"
4. "Unified Information Architecture Eliminates Friction"
5. "Full Device Parity, No Compromises"
6. "Rolling Activity-Based Sessions"
7. "Email as Critical Communication Channel"
8. "Admin Automation with Visible Confidence"
9. "League Creation is the Foundation"
10. "First-Time Success Builds Trust"

**Do not break**

- Do not add a native app, offline mode, or a desktop-only path.
- Do not hide "Current Week", "Standings", "History", or "Admin" in a hamburger. Do not show bottom and top tab bars at the same time.
- Do not put admin controls on the participant pick surface. Admin stays on the "Admin" tab, visible only to league administrators. The admin is still a full participant.
- Do not confirm a normal pre-deadline pick change. Confirm only destructive or post-deadline actions (override, delete, remove participant).
- Do not use a modal for ordinary success or error. Success of a pick is `PickStatusBanner`. Errors are inline, Snackbar, or a top `Alert`.
- Do not allow a duplicate team, a direct jailed-team pick, or a submission after the deadline.
- Do not show a participant's team to the admin before the deadline.
- Do not use gold for anything except the anti-jailed bonus. Do not communicate state by color alone.
- Do not use a second primary button in one view. Do not hide a disabled button.
- Do not add a tutorial or block the first session behind account creation before showing league context.
- Do not let a test league or a Week 1 preview look like live competition.
- Permanent delete stays high-friction: red button, modal, league name, typed `delete`. Same pattern for rehearsal-league delete "where practical."
- New flows stay on MUI theme tokens, Inter, 16px radius, 48px controls, 44px minimum targets, WCAG 2.1 Level A, visible focus, and keyboard access.
- Automation stays invisible to participants and visible to the admin (monitoring, verification, audit). The admin must be able to "know it worked" without doing the weekly job.
