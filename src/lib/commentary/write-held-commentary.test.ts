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

const replacedStatuses = {
  in: [CommentaryRunStatus.COMPLETED, CommentaryRunStatus.STOPPED],
};

type StoredCommentaryRow = {
  status: CommentaryRunStatus;
  sentences: string[];
  stopReason: string | null;
  spendUsd?: string;
};

type DeleteManyArgs = {
  where: { status?: CommentaryRunStatus | { in?: CommentaryRunStatus[] } };
};

function statusIsDeleted(
  status: CommentaryRunStatus,
  filter: DeleteManyArgs["where"]["status"],
): boolean {
  if (filter == null) return true;
  if (typeof filter === "string") return filter === status;
  return (filter.in ?? []).includes(status);
}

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
    let stored: StoredCommentaryRow | null = {
      status: CommentaryRunStatus.STOPPED,
      sentences: ["Kept from the stopped run."],
      stopReason: "gateway down",
      spendUsd: "0.2",
    };
    mockFindUnique.mockImplementation(async () => stored);
    mockDeleteMany.mockImplementation(async (args: DeleteManyArgs) => {
      if (stored != null && statusIsDeleted(stored.status, args.where.status)) {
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
        status: replacedStatuses,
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

  it("discards a completed row before the runner and does not send the digest", async () => {
    const previous = {
      status: CommentaryRunStatus.COMPLETED,
      sentences: ["Kept from the completed run."],
      stopReason: null,
      spendUsd: "0.4",
    };
    let stored: StoredCommentaryRow | null = previous;
    mockFindUnique.mockImplementation(async () => stored);
    mockDeleteMany.mockImplementation(async (args: DeleteManyArgs) => {
      if (stored != null && statusIsDeleted(stored.status, args.where.status)) {
        stored = null;
        return { count: 1 };
      }
      return { count: 0 };
    });
    mockRunCommentary.mockImplementation(async () => {
      if (stored != null) {
        return { sentences: stored.sentences };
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
        status: replacedStatuses,
      },
    });
    expect(mockDeleteMany.mock.invocationCallOrder[0]).toBeLessThan(
      mockRunCommentary.mock.invocationCallOrder[0],
    );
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
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("puts the completed row back when the runner throws and nothing was stored", async () => {
    const completed = {
      status: CommentaryRunStatus.COMPLETED,
      sentences: ["Alice took Buffalo for two."],
      stopReason: null,
      spendUsd: "0.4",
    };
    mockFindUnique.mockResolvedValueOnce(completed).mockResolvedValueOnce(null);
    mockRunCommentary.mockRejectedValue(new Error("league not found"));

    await expect(writeHeldCommentary({ leagueId: "lg-1", viewerUserId: "u-1" })).rejects.toThrow(
      "league not found",
    );
    expect(mockCreate).toHaveBeenCalledWith({
      data: {
        leagueId: "lg-1",
        nflSeasonYear: 2026,
        weekNumber: 13,
        status: CommentaryRunStatus.COMPLETED,
        stopReason: null,
        spendUsd: "0.4",
        sentences: ["Alice took Buffalo for two."],
      },
    });
  });

  it("leaves a stored stop in place of the completed note", async () => {
    const stopped = {
      status: CommentaryRunStatus.STOPPED,
      sentences: ["partial"],
      stopReason: "gateway down",
      spendUsd: "0.2",
    };
    let stored: StoredCommentaryRow | null = {
      status: CommentaryRunStatus.COMPLETED,
      sentences: ["Kept from the completed run."],
      stopReason: null,
      spendUsd: "0.4",
    };
    mockFindUnique.mockImplementation(async () => stored);
    mockDeleteMany.mockImplementation(async () => {
      stored = null;
      return { count: 1 };
    });
    mockRunCommentary.mockImplementation(async () => {
      stored = stopped;
      return { sentences: [] };
    });

    await expect(writeHeldCommentary({ leagueId: "lg-1", viewerUserId: "u-1" })).resolves.toEqual({
      ok: false,
      code: "NOT_STORED",
      stopReason: "gateway down",
    });
    expect(mockCreate).not.toHaveBeenCalled();
    expect(stored).toEqual(stopped);
  });

  it("does not restore the completed row when the runner throws after storing a stop", async () => {
    mockFindUnique
      .mockResolvedValueOnce({
        status: CommentaryRunStatus.COMPLETED,
        sentences: ["Kept from the completed run."],
        stopReason: null,
        spendUsd: "0.4",
      })
      .mockResolvedValueOnce({
        status: CommentaryRunStatus.STOPPED,
        sentences: ["partial"],
        stopReason: "gateway down",
      });
    mockRunCommentary.mockRejectedValue(new Error("model call failed"));

    await expect(writeHeldCommentary({ leagueId: "lg-1", viewerUserId: "u-1" })).rejects.toThrow(
      "model call failed",
    );
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("does not delete a started row, so the runner stops it without calling the model", async () => {
    let stored: StoredCommentaryRow | null = {
      status: CommentaryRunStatus.STARTED,
      sentences: ["Bob lost with the Jets."],
      stopReason: null,
      spendUsd: "0.1",
    };
    let modelCalled = false;
    mockFindUnique.mockImplementation(async () => stored);
    mockDeleteMany.mockImplementation(async (args: DeleteManyArgs) => {
      if (stored != null && statusIsDeleted(stored.status, args.where.status)) {
        stored = null;
        return { count: 1 };
      }
      return { count: 0 };
    });
    mockRunCommentary.mockImplementation(async () => {
      if (stored == null) {
        modelCalled = true;
        stored = completedRow;
        return { sentences: completedRow.sentences };
      }
      if (stored.status === CommentaryRunStatus.STARTED) {
        stored = {
          ...stored,
          status: CommentaryRunStatus.STOPPED,
          stopReason: "unfinished run",
        };
        return { sentences: [] };
      }
      return { sentences: stored.sentences };
    });

    await expect(writeHeldCommentary({ leagueId: "lg-1", viewerUserId: "u-1" })).resolves.toEqual({
      ok: false,
      code: "NOT_STORED",
      stopReason: "unfinished run",
    });
    expect(modelCalled).toBe(false);
    expect(stored).toMatchObject({
      status: CommentaryRunStatus.STOPPED,
      sentences: ["Bob lost with the Jets."],
      stopReason: "unfinished run",
    });
    expect(mockDeleteMany).toHaveBeenCalledWith({
      where: {
        leagueId: "lg-1",
        nflSeasonYear: 2026,
        weekNumber: 13,
        status: replacedStatuses,
      },
    });
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockSendTuesdayDigest).not.toHaveBeenCalled();
  });

  it("calls the runner when this week has no stored note", async () => {
    let stored: StoredCommentaryRow | null = null;
    mockFindUnique.mockImplementation(async () => stored);
    mockRunCommentary.mockImplementation(async () => {
      stored = completedRow;
      return { sentences: completedRow.sentences };
    });

    await expect(writeHeldCommentary({ leagueId: "lg-1", viewerUserId: "u-1" })).resolves.toEqual({
      ok: true,
      nflSeasonYear: 2026,
      weekNumber: 13,
      status: CommentaryRunStatus.COMPLETED,
      sentences: ["Alice took Buffalo for two."],
      stopReason: null,
    });
    expect(mockRunCommentary).toHaveBeenCalledWith({
      leagueId: "lg-1",
      nflSeasonYear: 2026,
      weekNumber: 13,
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
