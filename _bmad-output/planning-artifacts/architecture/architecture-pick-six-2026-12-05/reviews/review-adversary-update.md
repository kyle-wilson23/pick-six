# Adversary — AD-4 row vs roster

Spine: `ARCHITECTURE-SPINE.md` (not edited). One updated rule. Units are two epics, one level down. A pair is a hole only when both epics obey AD-4 and AD-1 to the letter and still disagree about whether a non-accepter's `LeagueMembership` is deleted at renewal, or whether they remain on the current roster. A reading those rules already forbid is not a hole.

Verdict: **pass**.

---

## Attack

Non-accepter: a role `MEMBER` who participated in the ended year, is invited by renew, and has not accepted. Admins are not this person. AD-3 writes the new year for ended-year admins, so they have a current-season row.

**Epic A — delete the row.** On renew commit, delete that `LeagueMembership`. The landing list, access check, and accept path then have no row, so they are gone from the roster. Accept inserts a new membership later.

**Epic B — keep them on the current roster.** Leave the row. The current roster stays today's membership list (`listLeagueRoster` / `leaguePlayerMembershipWhere`): every `ADMIN` or `MEMBER` except the superuser. The non-accepter is still listed. Access may also require a participation row, or it may stay the membership check.

Neither epic obeys both rules.

- Epic A violates AD-1 ("It does not delete … `LeagueMembership`") and AD-4 ("The membership row stays. Renew does not delete it."). A delete inside the transaction, a follow-up cleanup, or a soft stand-in that removes the row from this league is the same forbidden delete. Accept then has no "same row" to attach the new year to (AD-4).
- Epic B violates AD-4 ("The current roster is those same rows" — participation for the current season — and "a membership with no participation row for that year is off the roster and cannot open the league"). Keeping the membership query as the roster is the reading the rule closes. Gating access and still listing them is the same miss: the roster is that participation set, not the surviving memberships.

The two sentences that look opposed are doing different jobs. "Off the roster" is missing current-season participation. "The membership row stays" is not a SQL delete. An epic cannot obey both sentences and still pick either pole.

---

## Pairs that failed to diverge

- **When the row leaves the roster.** AD-2 makes the new `Season` current as soon as it is the greatest `nflSeasonYear`. AD-6 inserts that season in the renew transaction. AD-4 drops a membership with no row for that year at that moment. Waiting until an explicit decline, or until the next request, leaves them on the current roster and does not obey AD-4.
- **Admins and the superuser.** Ended-year admins get a new-year participation row (AD-3), so they stay on the roster without accepting. The superuser still has no participation row, still opens the league, and still cannot pick (AD-4). Neither is the non-accepter.
- **Past year vs current roster.** The ended-year participation row is what AD-6 invites from and what AD-8 lists for that year. Absence is only the new year. Deleting the membership to hide them from last year's standings is Epic A again. Leaving the membership and the ended-year row, and omitting only the new year, is the single path both rules allow.
- **Another members list.** A screen that lists every remaining `LeagueMembership` is not the current roster. Calling that list the current roster is Epic B. Both obedient epics show the same current roster: current-season participation only. The row remains for accept (AD-4, AD-7) and for the invite cohort (AD-6).
- **Column edits.** `LeagueMembership` has no status or removed flag. Changing `role` or `leagueId` to push them off a membership-shaped roster violates "the current roster is those same rows" if the roster set changes, and does no work if the roster is already the participation rows. Both obedient epics leave the same row in place, undeleted, and off the current roster until accept writes the new year on it.
