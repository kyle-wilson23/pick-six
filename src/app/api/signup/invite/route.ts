import { LeagueMembershipRole } from "@prisma/client";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";

import { prisma } from "@/lib/db";
import { isSuperuserEmail } from "@/lib/auth/is-superuser";
import {
  hashInviteToken,
  inviteSignupBodySchema,
  isInvitationUsable,
  SIGNUP_PASSWORD_POLICY_MESSAGE,
} from "@/lib/invitations";
import { upsertCurrentYearParticipation } from "@/lib/league/upsert-current-year-participation";
import { normalizeEmail } from "@/lib/normalize-email";
import { fullNameFromParts } from "@/lib/user-display-name";

const GENERIC_ERROR = {
  error: {
    code: "INVITE_INVALID" as const,
    message: "This invitation link is invalid or has expired.",
  },
};

const PASSWORD_POLICY_ERROR = {
  error: {
    code: "PASSWORD_POLICY" as const,
    message: SIGNUP_PASSWORD_POLICY_MESSAGE,
  },
};

export async function POST(request: Request) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json(GENERIC_ERROR, { status: 400 });
  }

  const parsed = inviteSignupBodySchema.safeParse(json);
  if (!parsed.success) {
    const onlyPassword = parsed.error.issues.every((issue) => issue.path[0] === "password");
    if (onlyPassword) {
      return NextResponse.json(PASSWORD_POLICY_ERROR, { status: 400 });
    }
    return NextResponse.json(GENERIC_ERROR, { status: 400 });
  }

  const { token, password, firstName, lastName } = parsed.data;
  const tokenHash = hashInviteToken(token);
  const now = new Date();
  const name = fullNameFromParts(firstName, lastName);

  try {
    await prisma.$transaction(async (tx) => {
      const invitation = await tx.invitation.findUnique({
        where: { tokenHash },
      });
      if (!invitation) {
        throw new Error("INVITE_BAD");
      }
      if (!isInvitationUsable(invitation, now)) {
        throw new Error("INVITE_BAD");
      }

      const email = normalizeEmail(invitation.invitedEmail);
      if (isSuperuserEmail(email)) {
        throw new Error("INVITE_BAD");
      }
      const existing = await tx.user.findUnique({ where: { email } });
      if (existing) {
        throw new Error("INVITE_BAD");
      }

      const passwordHash = await bcrypt.hash(password, 12);
      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          firstName,
          lastName,
          name,
        },
      });

      if (invitation.leagueId) {
        const membership = await tx.leagueMembership.upsert({
          where: {
            userId_leagueId: { userId: user.id, leagueId: invitation.leagueId },
          },
          create: {
            userId: user.id,
            leagueId: invitation.leagueId,
            role: LeagueMembershipRole.MEMBER,
          },
          update: {},
        });
        await upsertCurrentYearParticipation(tx, {
          leagueMembershipId: membership.id,
          leagueId: invitation.leagueId,
        });
      }

      await tx.invitation.update({
        where: { id: invitation.id },
        data: { consumedAt: now },
      });
    });
  } catch (e) {
    if (e instanceof Error && e.message === "INVITE_BAD") {
      return NextResponse.json(GENERIC_ERROR, { status: 400 });
    }
    const details =
      e instanceof Error
        ? { name: e.name, message: e.message, stack: e.stack }
        : { thrown: typeof e, value: String(e) };
    console.error("POST /api/signup/invite unexpected failure", details);
    return NextResponse.json(GENERIC_ERROR, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
