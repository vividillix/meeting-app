// 투표 날짜 한 번에 고르기 (전체 / 주말만 / 평일만 / 전체 해제)와 드래그 선택 계산
import { parseDateParts } from "./date";

export const QUICK_PICKS = [
  { key: "all", label: "전체" },
  { key: "weekend", label: "주말만" },
  { key: "weekday", label: "평일만" },
  { key: "none", label: "전체 해제" },
];

function isWeekend(dateStr) {
  const { weekday } = parseDateParts(dateStr);
  return weekday === 0 || weekday === 6;
}

/** 빠른 선택 결과. 지금 고른 날과 상관없이 그 조건의 날짜로 바꿈 */
export function quickPickDates(dates, key) {
  switch (key) {
    case "all":
      return [...dates];
    case "weekend":
      return dates.filter(isWeekend);
    case "weekday":
      return dates.filter((d) => !isWeekend(d));
    default:
      return [];
  }
}

/** 지금 선택이 어떤 빠른 선택과 똑같은지 (버튼을 눌린 상태로 보여 주기 위함). 없으면 null */
export function activeQuickPick(dates, selected) {
  if (selected.length === 0) return null;
  const chosen = new Set(selected);
  for (const { key } of QUICK_PICKS) {
    if (key === "none") continue;
    const target = quickPickDates(dates, key);
    if (target.length === chosen.size && target.every((d) => chosen.has(d))) return key;
  }
  return null;
}

/**
 * 드래그 결과. 시작한 칸이 안 고른 날이면 지나간 날을 모두 추가(add),
 * 고른 날이면 모두 빼기(remove). 순서는 투표 기간 순서로 맞춤
 */
export function applyDrag(dates, base, painted, mode) {
  const result = new Set(base);
  painted.forEach((d) => {
    if (mode === "add") result.add(d);
    else result.delete(d);
  });
  return dates.filter((d) => result.has(d));
}
