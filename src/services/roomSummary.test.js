import { describe, expect, it } from "vitest";
import { summarizeRoom } from "./roomSummary";

function room({ no = 1, status = "open", finalDate, myDates = [] } = {}) {
  return {
    title: "동기 모임",
    memberUids: { uid1: "솔지", uid2: "민수" },
    members: { 솔지: {}, 민수: {}, 하은: {} },
    round: {
      no,
      title: null,
      dates: ["2026-12-01", "2026-12-02", "2026-12-20"],
      votes: { 솔지: { dates: myDates }, 민수: { dates: ["2026-12-01"] }, 하은: { dates: [] } },
      status,
      finalDate,
    },
    history: [],
  };
}

describe("내 약속 요약", () => {
  it("내가 아직 안 골랐으면 '내 투표 아직'", () => {
    expect(summarizeRoom(room(), "uid1")).toEqual({
      title: "동기 모임",
      status: "todo",
      badge: "내 투표 아직",
      detail: "12월 1일 – 12월 20일 · 3명 중 1명 투표",
    });
  });

  it("골랐으면 '투표 중', 2회차부터는 회차 이름", () => {
    const s = summarizeRoom(room({ no: 3, myDates: ["2026-12-02"] }), "uid1");
    expect(s.title).toBe("동기 모임 · 3회차");
    expect(s.status).toBe("open");
    expect(s.detail).toBe("12월 1일 – 12월 20일 · 3명 중 2명 투표");
  });

  it("확정됐으면 확정일", () => {
    const s = summarizeRoom(room({ status: "closed", finalDate: "2026-12-20" }), "uid2");
    expect(s.status).toBe("done");
    expect(s.badge).toBe("12월 20일 (일) 확정");
  });

  it("내가 참가자가 아니면 null (강퇴·나가기)", () => {
    expect(summarizeRoom(room(), "someone-else")).toBe(null);
  });
});
