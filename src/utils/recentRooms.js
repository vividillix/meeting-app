// 이 기기(브라우저)에서 들어간 방 목록 — 첫 화면 "내 약속"에 씀
// reason: 회원가입이 없어서 서버에 "내 방 목록"이 없음 → 기기에 방 ID만 기억해 둠
// 저장 공간을 못 쓰는 환경(사생활 보호 모드 등)이면 조용히 빈 목록으로 동작
import { isValidRoomId } from "../shared/roomRules";

const STORAGE_KEY = "meeting-app:recent-rooms";
export const RECENT_ROOMS_MAX = 20;

function read() {
  try {
    const list = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(list) ? list.filter((item) => isValidRoomId(item?.id)) : [];
  } catch {
    return [];
  }
}

function write(list) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // 저장 못 해도 기능에는 지장 없음
  }
}

/** 최근에 들어간 순서대로 [{ id, title, visitedAt }] */
export function loadRecentRooms() {
  return read().sort((a, b) => (b.visitedAt || 0) - (a.visitedAt || 0));
}

/** 방에 들어갈 때마다 맨 앞으로 올림 (최대 20개) */
export function recordRecentRoom(id, title, now = Date.now()) {
  if (!isValidRoomId(id)) return;
  const rest = read().filter((item) => item.id !== id);
  write([{ id, title: title || "", visitedAt: now }, ...rest].slice(0, RECENT_ROOMS_MAX));
}

/** 방 제목이 바뀐 경우 순서는 그대로 두고 제목만 고침 */
export function renameRecentRoom(id, title) {
  write(read().map((item) => (item.id === id ? { ...item, title } : item)));
}

export function removeRecentRoom(id) {
  write(read().filter((item) => item.id !== id));
}

/**
 * 입력칸에 붙여 넣은 값에서 방 ID를 꺼냄.
 * "k7m2xq9pbd", "https://…/join/k7m2xq9pbd", 카톡 문구째 복사한 "[동기 모임] https://…" 모두 허용
 */
export function parseRoomInput(text) {
  const value = String(text || "").trim();
  if (!value) return null;

  const fromLink = value.match(/\/(?:join|room)\/([A-Za-z0-9_-]{1,64})/);
  if (fromLink) return fromLink[1];

  return isValidRoomId(value) ? value : null;
}
