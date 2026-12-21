// 카카오 로그인 (서버 전용). REST API 키·클라이언트 시크릿은 환경변수로만 받음
// 흐름: kakao-start가 카카오 로그인 화면으로 보냄 → 카카오가 /auth/kakao?code=… 로 돌려보냄
//       → 화면이 api/auth/kakao에 code를 보냄 → 여기서 카카오에 확인하고 회원번호·닉네임을 얻음
import { ROOM_ERRORS, throwRoomError } from "../../src/constants/roomErrors.js";

const AUTHORIZE_URL = "https://kauth.kakao.com/oauth/authorize";
const TOKEN_URL = "https://kauth.kakao.com/oauth/token";
const USER_URL = "https://kapi.kakao.com/v2/user/me";

export const KAKAO_CALLBACK_PATH = "/auth/kakao";
// 브라우저가 만든 무작위 값 (로그인 요청을 보낸 화면과 돌아온 화면이 같은지 확인용)
const STATE_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;

export function kakaoConfig() {
  const restKey = process.env.KAKAO_REST_API_KEY;
  if (!restKey) throwRoomError(ROOM_ERRORS.KAKAO_NOT_CONFIGURED);
  return { restKey, clientSecret: process.env.KAKAO_CLIENT_SECRET || "" };
}

/**
 * 이 요청이 들어온 사이트 주소 기준의 돌아올 주소.
 * reason: 배포(https://…vercel.app)와 로컬(http://localhost:5173) 모두 같은 코드로 동작.
 * 카카오 콘솔에 등록된 주소가 아니면 카카오가 거절하므로 임의 주소로 새지 않음
 */
export function callbackUrlFor(req) {
  const headers = req.headers || {};
  const host = headers["x-forwarded-host"] || headers.host;
  if (!host) throwRoomError(ROOM_ERRORS.KAKAO_LOGIN_FAILED);
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  const proto = local ? "http" : String(headers["x-forwarded-proto"] || "https").split(",")[0];
  return `${proto}://${host}${KAKAO_CALLBACK_PATH}`;
}

export function isValidState(state) {
  return typeof state === "string" && STATE_PATTERN.test(state);
}

export function authorizeUrl({ restKey, redirectUri, state }) {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: restKey,
    redirect_uri: redirectUri,
    state,
  });
  return `${AUTHORIZE_URL}?${params}`;
}

/** 카카오 사용자 정보 응답 → { kakaoId, nickname } */
export function parseKakaoUser(data) {
  const kakaoId = data?.id;
  if (kakaoId === undefined || kakaoId === null || !/^\d+$/.test(String(kakaoId))) {
    throwRoomError(ROOM_ERRORS.KAKAO_LOGIN_FAILED);
  }
  const nickname =
    data?.kakao_account?.profile?.nickname || data?.properties?.nickname || "";
  return { kakaoId: String(kakaoId), nickname: String(nickname).trim() };
}

/** 인가 코드 → 카카오 회원번호·닉네임. fetchImpl은 테스트용 */
export async function fetchKakaoUser({ code, redirectUri, config, fetchImpl = fetch }) {
  if (typeof code !== "string" || !code || code.length > 512) {
    throwRoomError(ROOM_ERRORS.KAKAO_LOGIN_FAILED);
  }

  const form = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: config.restKey,
    redirect_uri: redirectUri,
    code,
  });
  if (config.clientSecret) form.set("client_secret", config.clientSecret);

  const tokenRes = await fetchImpl(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" },
    body: form.toString(),
  });
  const token = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !token.access_token) {
    // 카카오 에러 코드(KOE…)는 서버 로그에만 남김 — 설정 문제를 찾을 때 확인
    console.error("[kakao] token exchange failed", tokenRes.status, token.error, token.error_code);
    throwRoomError(ROOM_ERRORS.KAKAO_LOGIN_FAILED);
  }

  const userRes = await fetchImpl(USER_URL, {
    headers: { Authorization: `Bearer ${token.access_token}` },
  });
  const user = await userRes.json().catch(() => ({}));
  if (!userRes.ok) {
    console.error("[kakao] user info failed", userRes.status, user.code);
    throwRoomError(ROOM_ERRORS.KAKAO_LOGIN_FAILED);
  }

  return parseKakaoUser(user);
}
