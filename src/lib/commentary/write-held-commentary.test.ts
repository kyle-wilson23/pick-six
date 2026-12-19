import { CommentaryRunStatus } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockResolveSeason = vi.hoisted(() => vi.fn());
const mockSubmissionStatus = vi.hoisted(() => vi.fn());
const mockDeleteMany = vi.hoisted(() => vi.fn());
const mockFindUnique = vi.hoisted(() => vi.fn());
const mockCreate = vi.hoisted(() => vi.fn());
const mockRunCommentary = vi.hoisted(() => vi.fn());
const mockReplaceCompleted = vi.hoisted(() => vi.fn());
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
  replaceCompletedCommentary: (...args: unknown[]) => mockReplaceCompleted(...args),
}));

vi.mock("@/lib/email/send-tuesday-digest", () => ({
  sendTuesdayDigest: (...args: unknown[]) => mockSendTuesdayDigest(...args),
}));

import { writeHeldCommentary } from "./write-held-commentary";

const completedRow = {
  id: "run-1",
  status: CommentaryRunStatus.COMPLETED,
  sentences: ["Alice took Buffalo for two."],
  stopReason: null,
  spendUsd: "0.2",
};

describe("writeHeldCommentary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockResolveSeason.mockResolvedValue({ nflSeasonYear: 2026 });
    mockSubmissionStatus.mockResolvedValue({ weekNumber: 13, participants: [] });
    mockDeleteMany.mockResolvedValue({ count: 1 });
    mockRunCommentary.mockResolvedValue({ sentences: ["Alice took Buffalo for two."] });
    mockReplaceCompleted.mockResolvedValue({
      stored: true,
      sentences: ["replacement that the stopped path must not keep"],
      stopReason: null,
    });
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
    mockRunCommentary.mockImplementation(async (args: { carriedSpendUsd?: string }) => {
      if (stored != null) {
        return { sentences: [] };
      }
      const carried = Number(args.carriedSpendUsd ?? 0);
      stored = {
        ...completedRow,
        spendUsd: String(carried + 0.001),
      };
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
      carriedSpendUsd: "0.2",
    });
    expect(written).toEqual({
      ok: true,
      nflSeasonYear: 2026,
      weekNumber: 13,
      status: CommentaryRunStatus.COMPLETED,
      sentences: ["Alice took Buffalo for two."],
      stopReason: null,
    });
    expect(mockReplaceCompleted).not.toHaveBeenCalled();
    expect(mockSendTuesdayDigest).not.toHaveBeenCalled();
    expect(stored).toMatchObject({ spendUsd: "0.201" });
  });

  it("replaces a completed note when the pass finishes and does not delete it first", async () => {
    const previous = ["Alice took Buffalo for two."];
    const next = ["Bob lost with the Jets."];
    let stored: {
      id: string;
      status: CommentaryRunStatus;
      sentences: string[];
      stopReason: string | null;
      spendUsd: string;
    } | null = {
      id: "run-1",
      status: CommentaryRunStatus.COMPLETED,
      sentences: previous,
      stopReason: null,
      spendUsd: "0.2",
    };
    mockFindUnique.mockImplementation(async () => stored);
    mockDeleteMany.mockImplementation(async () => {
      stored = null;
      return { count: 1 };
    });
    mockRunCommentary.mockImplementation(async () => {
      if (stored != null) {
        return { sentences: stored.sentences };
      }
      stored = {
        id: "run-2",
        status: CommentaryRunStatus.COMPLETED,
        sentences: next,
        stopReason: null,
        spendUsd: "0",
      };
      return { sentences: next };
    });
    mockReplaceCompleted.mockImplementation(async () => {
      if (stored == null) {
        throw new Error("replacement pass ran after the completed row was deleted");
      }
      stored = { ...stored, sentences: next, stopReason: null, spendUsd: "0.001" };
      return { stored: true, sentences: next, stopReason: null };
    });

    const written = await writeHeldCommentary({ leagueId: "lg-1", viewerUserId: "u-1" });

    expect(mockDeleteMany).not.toHaveBeenCalled();
    expect(mockRunCommentary).not.toHaveBeenCalled();
    expect(mockReplaceCompleted).toHaveBeenCalledWith({
      leagueId: "lg-1",
      nflSeasonYear: 2026,
      weekNumber: 13,
      runId: "run-1",
    });
    expect(written).toEqual({
      ok: true,
      nflSeasonYear: 2026,
      weekNumber: 13,
      status: CommentaryRunStatus.COMPLETED,
      sentences: next,
      stopReason: null,
    });
    expect(stored?.sentences).toEqual(next);
    expect(mockSendTuesdayDigest).not.toHaveBeenCalled();
  });

  it("leaves the completed sentences when the new pass stops", async () => {
    const previous = ["Alice took Buffalo for two."];
    const stored = {
      id: "run-1",
      status: CommentaryRunStatus.COMPLETED,
      sentences: previous,
      stopReason: null,
      spendUsd: "0.2",
    };
    mockFindUnique.mockImplementation(async () => stored);
    mockReplaceCompleted.mockResolvedValue({ stored: false, stopReason: "gateway down" });

    await expect(writeHeldCommentary({ leagueId: "lg-1", viewerUserId: "u-1" })).resolves.toEqual({
      ok: false,
      code: "NOT_STORED",
      stopReason: "gateway down",
    });
    expect(stored).toEqual({
      id: "run-1",
      status: CommentaryRunStatus.COMPLETED,
      sentences: previous,
      stopReason: null,
      spendUsd: "0.2",
    });
    expect(mockDeleteMany).not.toHaveBeenCalled();
    expect(mockRunCommentary).not.toHaveBeenCalled();
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockSendTuesdayDigest).not.toHaveBeenCalled();
  });

  it("leaves the completed sentences when the new pass throws", async () => {
    const stored = {
      id: "run-1",
      status: CommentaryRunStatus.COMPLETED,
      sentences: ["Alice took Buffalo for two."],
      stopReason: null,
      spendUsd: "0.2",
    };
    mockFindUnique.mockImplementation(async () => stored);
    mockReplaceCompleted.mockRejectedValue(new Error("league not found"));

    await expect(writeHeldCommentary({ leagueId: "lg-1", viewerUserId: "u-1" })).rejects.toThrow(
      "league not found",
    );
    expect(stored).toEqual({
      id: "run-1",
      status: CommentaryRunStatus.COMPLETED,
      sentences: ["Alice took Buffalo for two."],
      stopReason: null,
      spendUsd: "0.2",
    });
    expect(mockDeleteMany).not.toHaveBeenCalled();
    expect(mockRunCommentary).not.toHaveBeenCalled();
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockSendTuesdayDigest).not.toHaveBeenCalled();
  });

  it("does not delete a started row and does not call the model", async () => {
    let stored: {
      id: string;
      status: CommentaryRunStatus;
      sentences: string[];
      stopReason: string | null;
      spendUsd: string;
    } | null = {
      id: "run-1",
      status: CommentaryRunStatus.STARTED,
      sentences: ["partial"],
      stopReason: null,
      spendUsd: "0.1",
    };
    mockFindUnique.mockImplementation(async () => stored);
    mockDeleteMany.mockImplementation(async (args: { where?: { status?: CommentaryRunStatus } }) => {
      const deletesStopped =
        args.where?.status === CommentaryRunStatus.STOPPED &&
        stored?.status === CommentaryRunStatus.STOPPED;
      if (deletesStopped) {
        stored = null;
        return { count: 1 };
      }
      return { count: 0 };
    });
    mockRunCommentary.mockImplementation(async () => {
      if (stored?.status !== CommentaryRunStatus.STARTED) {
        return { sentences: stored?.sentences ?? [] };
      }
      stored = { ...stored, status: CommentaryRunStatus.STOPPED, stopReason: "unfinished run" };
      return { sentences: [] };
    });

    await expect(writeHeldCommentary({ leagueId: "lg-1", viewerUserId: "u-1" })).resolves.toEqual({
      ok: false,
      code: "NOT_STORED",
      stopReason: "unfinished run",
    });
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
    expect(mockReplaceCompleted).not.toHaveBeenCalled();
    expect(mockCreate).not.toHaveBeenCalled();
    expect(stored).toEqual({
      id: "run-1",
      status: CommentaryRunStatus.STOPPED,
      sentences: ["partial"],
      stopReason: "unfinished run",
      spendUsd: "0.1",
    });
  });

  it("returns the stored quiet reason after a completed replace", async () => {
    mockReplaceCompleted.mockResolvedValue({
      stored: true,
      sentences: ["Quiet week. Nothing new for the record book."],
      stopReason: "quiet: model proposed nothing",
    });

    await expect(writeHeldCommentary({ leagueId: "lg-1", viewerUserId: "u-1" })).resolves.toEqual({
      ok: true,
      nflSeasonYear: 2026,
      weekNumber: 13,
      status: CommentaryRunStatus.COMPLETED,
      sentences: ["Quiet week. Nothing new for the record book."],
      stopReason: "quiet: model proposed nothing",
    });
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
    expect(mockRunCommentary).toHaveBeenCalledWith({
      leagueId: "lg-1",
      nflSeasonYear: 2026,
      weekNumber: 13,
      carriedSpendUsd: "0.2",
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
