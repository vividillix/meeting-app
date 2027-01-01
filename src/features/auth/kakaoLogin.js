// 카카오 로그인 시작·마무리 (화면 쪽)
// 1) startKakaoLogin: 무작위 state를 기기에 적어 두고 서버(api/auth/start)를 거쳐 카카오 로그인 화면으로
// 2) 카카오가 /auth/kakao?code=…&state=… 로 돌려보냄 → completeKakaoLogin이 state를 확인하고 서버에 code 전달
// 3) 서버가 준 토큰으로 Firebase 로그인 → 원래 보던 화면으로
import { callApi } from "../../lib/api";
import { logout, signInWithKakaoToken } from "../../lib/auth";
import { loadRecentRooms } from "../../utils/recentRooms";

const PENDING_KEY = "meeting-app:kakao-login";
const NICKNAME_KEY = "meeting-app:kakao-nickname";
const PENDING_MAX_AGE_MS = 10 * 60 * 1000;

function storage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function randomState() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** 다른 사이트로 튀지 않게, 우리 사이트 안의 경로만 허용 */
export function safeReturnPath(path) {
  return typeof path === "string" && path.startsWith("/") && !path.startsWith("//") ? path : "/";
}

export function startKakaoLogin(returnTo = window.location.pathname) {
  const state = randomState();
  storage()?.setItem(
    PENDING_KEY,
    JSON.stringify({ state, returnTo: safeReturnPath(returnTo), at: Date.now() })
  );
  window.location.assign(`/api/auth/start?state=${encodeURIComponent(state)}`);
}

const CALLBACK_ERRORS = {
  access_denied: "카카오 로그인을 취소했어요",
  not_configured: "카카오 로그인이 아직 준비되지 않았어요",
};

/**
 * /auth/kakao 화면에서 호출. 성공하면 돌아갈 경로를 반환, 실패하면 사용자에게 보여 줄 메시지로 에러를 던짐
 */
export async function completeKakaoLogin(search) {
  const params = new URLSearchParams(search);
  const store = storage();
  let pending;
  try {
    pending = JSON.parse(store?.getItem(PENDING_KEY) || "null");
  } catch {
    pending = null;
  }
  store?.removeItem(PENDING_KEY);

  const error = params.get("error");
  if (error) {
    throw new Error(CALLBACK_ERRORS[error] || "카카오 로그인에 실패했어요. 다시 시도해 주세요");
  }

  // reason: 다른 사람이 만든 로그인 링크로 엉뚱한 계정에 로그인되는 걸 막음
  const fresh = pending && Date.now() - pending.at < PENDING_MAX_AGE_MS;
  if (!fresh || params.get("state") !== pending.state || !params.get("code")) {
    throw new Error("로그인 시간이 지났거나 다른 창에서 시작한 로그인이에요. 다시 시도해 주세요");
  }

  const { token, nickname } = await callApi("auth/kakao", {
    code: params.get("code"),
    // 로그인 전에 이 기기에서 들어가 있던 방은 카카오 계정에도 연결
    carryRoomIds: loadRecentRooms().map((room) => room.id),
  });
  await signInWithKakaoToken(token);
  if (nickname) storage()?.setItem(NICKNAME_KEY, nickname);

  return safeReturnPath(pending.returnTo);
}

/** 카카오 닉네임 (입장·방 만들기 닉네임 기본값) */
export function savedKakaoNickname() {
  try {
    return storage()?.getItem(NICKNAME_KEY) || "";
  } catch {
    return "";
  }
}

/**
 * 탈퇴: 서버가 카카오 연결 끊기·내 약속 목록·계정을 지운 뒤, 이 브라우저는 익명 상태로 돌아감.
 * 방장인 방이 있으면 서버가 HOST_ROOMS 에러로 막음 (메시지에 방 이름이 들어 있음)
 */
export async function withdrawAccount() {
  await callApi("auth/withdraw", {});
  try {
    storage()?.removeItem(NICKNAME_KEY);
  } catch {
    // 지우지 못해도 다음 로그인 때 덮어씀
  }
  await logout();
}
