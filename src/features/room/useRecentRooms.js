import { useEffect, useState } from "react";
import { ensureUser } from "../../lib/auth";
import { fetchRoom } from "../../repositories/roomRepository";
import { summarizeRoom } from "../../services/roomSummary";
import { loadRecentRooms, removeRecentRoom, renameRecentRoom } from "../../utils/recentRooms";

/**
 * 첫 화면 "내 약속": 이 기기에서 들어간 방들의 지금 상태.
 * 사라졌거나(자동 삭제·방 삭제) 내가 더 이상 참가자가 아닌 방은 목록에서 지움.
 * 반환: { loading, rooms: [{ id, title, status, badge, detail }] }
 */
export function useRecentRooms() {
  const [initial] = useState(loadRecentRooms);
  const [state, setState] = useState(() => ({
    loading: initial.length > 0,
    // reason: 불러오는 동안에도 저장해 둔 제목으로 목록 자리를 먼저 보여 줌
    rooms: initial.map(({ id, title }) => ({ id, title, status: "loading", badge: "", detail: "" })),
  }));

  useEffect(() => {
    if (initial.length === 0) return undefined;
    let cancelled = false;

    (async () => {
      let uid = null;
      try {
        uid = (await ensureUser()).uid;
      } catch {
        if (!cancelled) setState((prev) => ({ ...prev, loading: false }));
        return;
      }

      const results = await Promise.all(
        initial.map(async ({ id, title }) => {
          try {
            const { exists, data } = await fetchRoom(id);
            const summary = exists ? summarizeRoom(data, uid) : null;
            if (!summary) {
              removeRecentRoom(id);
              return null;
            }
            if (data.title !== title) renameRecentRoom(id, data.title);
            return { id, ...summary };
          } catch {
            // 네트워크 문제 등: 지우지 않고 저장된 제목만 보여 줌
            return { id, title, status: "unknown", badge: "", detail: "" };
          }
        })
      );

      if (!cancelled) setState({ loading: false, rooms: results.filter(Boolean) });
    })();

    return () => {
      cancelled = true;
    };
  }, [initial]);

  return state;
}
