import { describe, expect, it } from "vitest";
import { activeQuickPick, applyDrag, quickPickDates } from "./quickPick";

// 2026-12-11(금) ~ 2026-12-15(화)
const dates = ["2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15"];

describe("빠른 선택", () => {
  it("전체 / 주말만 / 평일만 / 전체 해제", () => {
    expect(quickPickDates(dates, "all")).toEqual(dates);
    expect(quickPickDates(dates, "weekend")).toEqual(["2026-12-12", "2026-12-13"]);
    expect(quickPickDates(dates, "weekday")).toEqual(["2026-12-11", "2026-12-14", "2026-12-15"]);
    expect(quickPickDates(dates, "none")).toEqual([]);
  });

  it("지금 선택과 똑같은 빠른 선택을 찾는다 (순서 무관)", () => {
    expect(activeQuickPick(dates, ["2026-12-13", "2026-12-12"])).toBe("weekend");
    expect(activeQuickPick(dates, dates)).toBe("all");
    expect(activeQuickPick(dates, ["2026-12-12"])).toBe(null);
    expect(activeQuickPick(dates, [])).toBe(null);
  });
});

describe("드래그 선택", () => {
  it("add: 지나간 날을 더하고 기간 순서로 정렬", () => {
    expect(applyDrag(dates, ["2026-12-15"], ["2026-12-12", "2026-12-11"], "add")).toEqual([
      "2026-12-11",
      "2026-12-12",
      "2026-12-15",
    ]);
  });

  it("remove: 지나간 날만 빼고 나머지는 그대로", () => {
    expect(applyDrag(dates, dates, ["2026-12-12", "2026-12-13"], "remove")).toEqual([
      "2026-12-11",
      "2026-12-14",
      "2026-12-15",
    ]);
  });
});
