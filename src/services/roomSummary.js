// 첫 화면 "내 약속" 한 줄에 보여 줄 방 요약
import {
  finalDateOf,
  getMemberName,
  memberNames,
  roundDates,
  roundLabel,
  roundVotes,
} from "../shared/roomRules";
import { formatMonthDay, formatWeekday } from "../utils/date";

function shortDay(dateStr) {
  return `${formatMonthDay(dateStr)} (${formatWeekday(dateStr).slice(0, 1)})`;
}

/**
 * 반환: null(내가 참가자가 아님 — 강퇴·나가기) 또는
 * { title, status: "done" | "todo" | "open", badge, detail }
 * - done: 날짜 확정 → badge "12월 14일 (일) 확정"
 * - todo: 투표 중인데 내가 아직 안 고름 → badge "내 투표 아직"
 * - open: 투표 중 → badge "투표 중"
 */
export function summarizeRoom(room, uid) {
  const me = getMemberName(room, uid);
  if (!room || !me) return null;

  const round = room.round || {};
  const showRound = (round.no ?? 1) > 1 || Boolean(round.title?.trim());
  const title = showRound ? `${room.title} · ${roundLabel(round)}` : room.title;
  const members = memberNames(room);
  const votes = roundVotes(room);
  const finalDate = finalDateOf(room);

  if (finalDate) {
    return { title, status: "done", badge: `${shortDay(finalDate)} 확정`, detail: `${members.length}명 참여` };
  }

  const dates = roundDates(room);
  const voted = members.filter((name) => votes[name]?.dates?.length > 0).length;
  const range =
    dates.length > 0 ? `${formatMonthDay(dates[0])} – ${formatMonthDay(dates[dates.length - 1])} · ` : "";
  const mineDone = votes[me]?.dates?.length > 0;

  return {
    title,
    status: mineDone ? "open" : "todo",
    badge: mineDone ? "투표 중" : "내 투표 아직",
    detail: `${range}${members.length}명 중 ${voted}명 투표`,
  };
}
