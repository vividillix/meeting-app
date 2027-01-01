// 계정 종류 구분 (브라우저·서버 공용)
// - 익명 계정: Firebase가 브라우저마다 만들어 주는 무작위 ID
// - 카카오 계정: "kakao:<카카오 회원번호>" — 어느 기기에서 로그인해도 같은 ID
export const KAKAO_UID_PREFIX = "kakao:";

export function isKakaoUid(uid) {
  return typeof uid === "string" && uid.startsWith(KAKAO_UID_PREFIX);
}

export function kakaoUid(kakaoId) {
  return `${KAKAO_UID_PREFIX}${kakaoId}`;
}

export function kakaoIdFromUid(uid) {
  return isKakaoUid(uid) ? uid.slice(KAKAO_UID_PREFIX.length) : null;
}
