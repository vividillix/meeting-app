import { onAuthStateChanged, signInAnonymously, signInWithCustomToken, signOut } from "firebase/auth";
import { isKakaoUid } from "../shared/account";
import { auth } from "./firebase";

let signingIn = null;

/**
 * 브라우저마다 보이지 않는 익명 계정을 하나 만들어 계속 씀 (회원가입 화면 없음).
 * 방 참가 정보는 이 계정 ID(uid)에 연결되므로, 같은 브라우저에서는 비밀번호 없이 다시 들어옴.
 */
export async function ensureUser() {
  await auth.authStateReady();
  if (auth.currentUser) return auth.currentUser;

  if (!signingIn) {
    signingIn = signInAnonymously(auth)
      .then((credential) => credential.user)
      .finally(() => {
        signingIn = null;
      });
  }

  return signingIn;
}

export async function getIdToken() {
  const user = await ensureUser();
  return user.getIdToken();
}

/** 카카오 로그인 서버(api/auth/kakao)가 준 토큰으로 로그인 — 계정 ID가 "kakao:<회원번호>"로 바뀜 */
export async function signInWithKakaoToken(token) {
  const credential = await signInWithCustomToken(auth, token);
  return credential.user;
}

/** 로그아웃 → 다시 이 브라우저의 익명 계정으로 */
export async function logout() {
  await signOut(auth);
  return ensureUser();
}

export function isKakaoUser(user) {
  return isKakaoUid(user?.uid);
}

/** 로그인 상태가 바뀔 때마다 callback(user) — 반환값으로 구독 해제 */
export function subscribeUser(callback) {
  return onAuthStateChanged(auth, callback);
}
