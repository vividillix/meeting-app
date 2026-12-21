import { useEffect, useState } from "react";
import { ensureUser, isKakaoUser, subscribeUser } from "../../lib/auth";

/**
 * 지금 로그인한 계정. 아무 계정도 없으면 익명 계정을 만들어 둠.
 * 반환: { user, ready, isKakao }
 */
export function useAuthUser() {
  const [state, setState] = useState({ user: null, ready: false });

  useEffect(() => {
    ensureUser().catch(() => {});
    return subscribeUser((user) => {
      if (user) setState({ user, ready: true });
    });
  }, []);

  return { ...state, isKakao: isKakaoUser(state.user) };
}
