import { useEffect, useState } from "react";
import { fetchRoom, fetchUserRoomIds } from "../../repositories/roomRepository";
import { summarizeRoom } from "../../services/roomSummary";
import { loadRecentRooms, removeRecentRoom, renameRecentRoom } from "../../utils/recentRooms";

const SERVER_LIST_MAX = 30;

/**
 * 첫 화면 "내 약속": 들어간 방들의 지금 상태.
 * - 이 기기에서 들어간 방 (기기 저장)
 * - 카카오 로그인이면 서버에 저장된 내 방도 합침 → 다른 기기에서 들어간 방까지
 * 사라졌거나(자동 삭제·방 삭제) 내가 더 이상 참가자가 아닌 방은 목록에서 지움.
 * user: useAuthUser()의 user (없으면 아직 확인 중)
 * 반환: { loading, rooms: [{ id, title, status, badge, detail }] }
 */
export function useRecentRooms(user, isKakao) {
  const uid = user?.uid;
  const [state, setState] = useState(() => {
    const local = loadRecentRooms();
    return {
      loading: true,
      // reason: 불러오는 동안에도 저장해 둔 제목으로 목록 자리를 먼저 보여 줌
      rooms: local.map(({ id, title }) => ({ id, title, status: "loading", badge: "", detail: "" })),
    };
  });

  useEffect(() => {
    if (!uid) return undefined;
    let cancelled = false;

    (async () => {
      const local = loadRecentRooms();
      let serverIds = [];
      if (isKakao) {
        try {
          serverIds = (await fetchUserRoomIds(uid)).slice(0, SERVER_LIST_MAX);
        } catch {
          serverIds = [];
        }
      }

      // 기기 목록 순서(최근 들어간 순) 먼저, 그다음 다른 기기에서 들어간 방
      const localIds = new Set(local.map((room) => room.id));
      const entries = [
        ...local,
        ...serverIds.filter((id) => !localIds.has(id)).map((id) => ({ id, title: "", server: true })),
      ];

      const results = await Promise.all(
        entries.map(async ({ id, title, server }) => {
          try {
            const { exists, data } = await fetchRoom(id);
            const summary = exists ? summarizeRoom(data, uid) : null;
            if (!summary) {
              if (!server) removeRecentRoom(id);
              return null;
            }
            if (!server && data.title !== title) renameRecentRoom(id, data.title);
            return { id, ...summary };
          } catch {
            // 네트워크 문제 등: 지우지 않고 저장된 제목만 보여 줌
            return server ? null : { id, title, status: "unknown", badge: "", detail: "" };
          }
        })
      );

      if (!cancelled) setState({ loading: false, rooms: results.filter(Boolean) });
    })();

    return () => {
      cancelled = true;
    };
  }, [uid, isKakao]);

  return state;
}
