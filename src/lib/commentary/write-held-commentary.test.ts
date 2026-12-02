import { CommentaryRunStatus } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockResolveSeason = vi.hoisted(() => vi.fn());
const mockSubmissionStatus = vi.hoisted(() => vi.fn());
const mockDeleteMany = vi.hoisted(() => vi.fn());
const mockFindUnique = vi.hoisted(() => vi.fn());
const mockRunCommentary = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  prisma: {
    season: {},
    commentaryRun: {
      deleteMany: (...args: unknown[]) => mockDeleteMany(...args),
      findUnique: (...args: unknown[]) => mockFindUnique(...args),
    },
  },
}));

vi.mock("@/lib/league/resolve-current-season", () => ({
  resolveCurrentSeasonForLeague: (...args: unknown[]) => mockResolveSeason(...args),
}));

vi.mock("@/lib/admin/build-submission-status", () => ({
  buildSubmissionStatus: (...args: unknown[]) => mockSubmissionStatus(...args),
}));

vi.mock("./run-commentary", () => ({
  runCommentary: (...args: unknown[]) => mockRunCommentary(...args),
}));

import { writeHeldCommentary } from "./write-held-commentary";

describe("writeHeldCommentary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockResolveSeason.mockResolvedValue({ nflSeasonYear: 2026 });
    mockSubmissionStatus.mockResolvedValue({ weekNumber: 13, participants: [] });
    mockDeleteMany.mockResolvedValue({ count: 1 });
    mockRunCommentary.mockResolvedValue({ sentences: ["Alice took Buffalo for two."] });
    mockFindUnique.mockResolvedValue({
      status: CommentaryRunStatus.COMPLETED,
      sentences: ["Alice took Buffalo for two."],
      stopReason: null,
    });
  });

  it("drops a stopped row, writes the active week, and does not touch the digest", async () => {
    const written = await writeHeldCommentary({ leagueId: "lg-1", viewerUserId: "u-1" });

    expect(mockDeleteMany).toHaveBeenCalledWith({
      where: {
        leagueId: "lg-1",
        nflSeasonYear: 2026,
        weekNumber: 13,
        status: CommentaryRunStatus.STOPPED,
      },
    });
    expect(mockRunCommentary).toHaveBeenCalledWith({
      leagueId: "lg-1",
      nflSeasonYear: 2026,
      weekNumber: 13,
    });
    expect(written).toEqual({
      ok: true,
      nflSeasonYear: 2026,
      weekNumber: 13,
      status: CommentaryRunStatus.COMPLETED,
      sentences: ["Alice took Buffalo for two."],
      stopReason: null,
    });
  });

  it("returns no active week without calling the model", async () => {
    mockSubmissionStatus.mockResolvedValue({ weekNumber: null, participants: [] });

    await expect(
      writeHeldCommentary({ leagueId: "lg-1", viewerUserId: "u-1" }),
    ).resolves.toEqual({ ok: false, code: "NO_ACTIVE_WEEK" });
    expect(mockDeleteMany).not.toHaveBeenCalled();
    expect(mockRunCommentary).not.toHaveBeenCalled();
  });
});
