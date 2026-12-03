import { CommentaryRunStatus } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockResolveSeason = vi.hoisted(() => vi.fn());
const mockSubmissionStatus = vi.hoisted(() => vi.fn());
const mockDeleteMany = vi.hoisted(() => vi.fn());
const mockFindUnique = vi.hoisted(() => vi.fn());
const mockCreate = vi.hoisted(() => vi.fn());
const mockRunCommentary = vi.hoisted(() => vi.fn());
const mockSendTuesdayDigest = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  prisma: {
    season: {},
    commentaryRun: {
      deleteMany: (...args: unknown[]) => mockDeleteMany(...args),
      findUnique: (...args: unknown[]) => mockFindUnique(...args),
      create: (...args: unknown[]) => mockCreate(...args),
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

vi.mock("@/lib/email/send-tuesday-digest", () => ({
  sendTuesdayDigest: (...args: unknown[]) => mockSendTuesdayDigest(...args),
}));

import { writeHeldCommentary } from "./write-held-commentary";

const completedRow = {
  status: CommentaryRunStatus.COMPLETED,
  sentences: ["Alice took Buffalo for two."],
  stopReason: null,
};

describe("writeHeldCommentary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockResolveSeason.mockResolvedValue({ nflSeasonYear: 2026 });
    mockSubmissionStatus.mockResolvedValue({ weekNumber: 13, participants: [] });
    mockDeleteMany.mockResolvedValue({ count: 1 });
    mockRunCommentary.mockResolvedValue({ sentences: ["Alice took Buffalo for two."] });
    mockFindUnique.mockResolvedValue(completedRow);
    mockCreate.mockResolvedValue({});
  });

  it("drops a stopped row, writes the active week, and does not send the digest", async () => {
    let stored: {
      status: CommentaryRunStatus;
      sentences: string[];
      stopReason: string | null;
      spendUsd?: string;
    } | null = {
      status: CommentaryRunStatus.STOPPED,
      sentences: ["Kept from the stopped run."],
      stopReason: "gateway down",
      spendUsd: "0.2",
    };
    mockFindUnique.mockImplementation(async () => stored);
    mockDeleteMany.mockImplementation(async () => {
      if (stored?.status === CommentaryRunStatus.STOPPED) {
        stored = null;
        return { count: 1 };
      }
      return { count: 0 };
    });
    mockRunCommentary.mockImplementation(async () => {
      if (stored != null) {
        return { sentences: [] };
      }
      stored = completedRow;
      return { sentences: completedRow.sentences };
    });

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
    expect(mockSendTuesdayDigest).not.toHaveBeenCalled();
  });

  it("reports a stopped run instead of a stored note", async () => {
    mockFindUnique.mockResolvedValue({
      status: CommentaryRunStatus.STOPPED,
      sentences: ["partial"],
      stopReason: "gateway down",
      spendUsd: "0.2",
    });

    await expect(writeHeldCommentary({ leagueId: "lg-1", viewerUserId: "u-1" })).resolves.toEqual({
      ok: false,
      code: "NOT_STORED",
      stopReason: "gateway down",
    });
  });

  it("reports a missing row instead of a stored note", async () => {
    mockFindUnique.mockResolvedValue(null);

    await expect(writeHeldCommentary({ leagueId: "lg-1", viewerUserId: "u-1" })).resolves.toEqual({
      ok: false,
      code: "NOT_STORED",
      stopReason: null,
    });
  });

  it("puts the stopped row back when the runner throws and nothing was stored", async () => {
    const stopped = {
      status: CommentaryRunStatus.STOPPED,
      sentences: ["Alice took Buffalo for two."],
      stopReason: "gateway down",
      spendUsd: "0.2",
    };
    mockFindUnique.mockResolvedValueOnce(stopped).mockResolvedValueOnce(null);
    mockRunCommentary.mockRejectedValue(new Error("league not found"));

    await expect(writeHeldCommentary({ leagueId: "lg-1", viewerUserId: "u-1" })).rejects.toThrow(
      "league not found",
    );
    expect(mockCreate).toHaveBeenCalledWith({
      data: {
        leagueId: "lg-1",
        nflSeasonYear: 2026,
        weekNumber: 13,
        status: CommentaryRunStatus.STOPPED,
        stopReason: "gateway down",
        spendUsd: "0.2",
        sentences: ["Alice took Buffalo for two."],
      },
    });
  });

  it("leaves a row the runner stored when the runner throws", async () => {
    mockFindUnique
      .mockResolvedValueOnce({
        status: CommentaryRunStatus.STOPPED,
        sentences: ["old"],
        stopReason: "gateway down",
        spendUsd: "0.2",
      })
      .mockResolvedValueOnce({ status: CommentaryRunStatus.STARTED });
    mockRunCommentary.mockRejectedValue(new Error("model call failed"));

    await expect(writeHeldCommentary({ leagueId: "lg-1", viewerUserId: "u-1" })).rejects.toThrow(
      "model call failed",
    );
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("returns no active week without calling the model", async () => {
    mockSubmissionStatus.mockResolvedValue({ weekNumber: null, participants: [] });

    await expect(writeHeldCommentary({ leagueId: "lg-1", viewerUserId: "u-1" })).resolves.toEqual({
      ok: false,
      code: "NO_ACTIVE_WEEK",
    });
    expect(mockDeleteMany).not.toHaveBeenCalled();
    expect(mockRunCommentary).not.toHaveBeenCalled();
  });
});
