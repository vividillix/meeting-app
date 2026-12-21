// 카카오 계정별 "내 약속" 목록: users/{계정ID}.rooms.{방ID} = { addedAt }
// - 서버 함수만 씀 (보안 규칙: 브라우저는 내 문서 읽기만)
// - 익명 계정은 기기마다 바뀌므로 저장하지 않음 (기기 목록으로 충분)
import { FieldValue } from "firebase-admin/firestore";
import { isKakaoUid } from "../../src/shared/account.js";
import { adminDb } from "./firebaseAdmin.js";

export { kakaoUidsOf } from "./roomPlans.js";

const MERGE = { merge: true };

export function userRef(uid) {
  return adminDb.collection("users").doc(uid);
}

/** 트랜잭션·배치(tx)에 "목록에 방 추가" 쓰기를 예약. 카카오 계정이 아니면 아무것도 안 함 */
export function addUserRoom(tx, uid, roomId, now = new Date()) {
  if (!isKakaoUid(uid)) return;
  tx.set(userRef(uid), { rooms: { [roomId]: { addedAt: now } } }, MERGE);
}

export function removeUserRooms(tx, uids, roomId) {
  uids.filter(isKakaoUid).forEach((uid) => {
    tx.set(userRef(uid), { rooms: { [roomId]: FieldValue.delete() } }, MERGE);
  });
}
