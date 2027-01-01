// POST /api/auth/withdraw — 카카오 로그인 사용자 탈퇴
// 1) 방장인 방이 있으면 막음 (먼저 방장을 넘기거나 방을 삭제)
// 2) 카카오 연결 끊기 (Admin 키)
// 3) 각 방과의 연결(memberUids) 해제 — 방에 남긴 닉네임·투표는 방이 자동 삭제될 때 함께 지워짐
// 4) 내 약속 목록(users 문서)과 Firebase 계정 삭제
import { FieldValue } from "firebase-admin/firestore";
import { ROOM_ERRORS, throwRoomError } from "../../src/constants/roomErrors.js";
import { isKakaoUid, kakaoIdFromUid } from "../../src/shared/account.js";
import { adminAuth, adminDb } from "../_lib/firebaseAdmin.js";
import { createHandler } from "../_lib/handler.js";
import { kakaoAdminKey, unlinkKakaoUser } from "../_lib/kakao.js";
import { userRef } from "../_lib/userRooms.js";

const MERGE = { merge: true };

async function loadMyRooms(uid) {
  const userSnap = await userRef(uid).get();
  const roomIds = Object.keys(userSnap.exists ? userSnap.data().rooms || {} : {});
  const snaps = await Promise.all(roomIds.map((id) => adminDb.collection("rooms").doc(id).get()));
  return snaps.filter((snap) => snap.exists).map((snap) => ({ id: snap.id, data: snap.data() }));
}

export default createHandler(async ({ uid }) => {
  if (!isKakaoUid(uid)) {
    throwRoomError(ROOM_ERRORS.VALIDATION, "카카오로 로그인한 상태에서만 탈퇴할 수 있어요");
  }
  const adminKey = kakaoAdminKey();

  const rooms = await loadMyRooms(uid);
  const hostRooms = rooms.filter(({ data }) => {
    const name = data.memberUids?.[uid];
    return name && data.hostId === name;
  });
  if (hostRooms.length > 0) {
    const titles = hostRooms.map(({ data }) => `'${data.title}'`).join(", ");
    throwRoomError(
      ROOM_ERRORS.HOST_ROOMS,
      `방장인 방이 ${hostRooms.length}개 있어요 (${titles}). 먼저 방장을 넘기거나 방을 삭제해 주세요`
    );
  }

  // reason: 외부(카카오) 작업을 먼저 — 실패하면 우리 데이터는 그대로 두고 다시 시도할 수 있게
  await unlinkKakaoUser({ kakaoId: kakaoIdFromUid(uid), adminKey });

  await Promise.all(
    rooms.map(({ id }) =>
      adminDb
        .runTransaction(async (tx) => {
          const roomRef = adminDb.collection("rooms").doc(id);
          const snap = await tx.get(roomRef);
          if (!snap.exists || !snap.data().memberUids?.[uid]) return;
          tx.set(roomRef, { memberUids: { [uid]: FieldValue.delete() } }, MERGE);
        })
        .catch((error) => console.error("[withdraw] room unlink failed", id, error?.message))
    )
  );

  await userRef(uid).delete();
  await adminAuth.deleteUser(uid).catch((error) => {
    if (error?.code !== "auth/user-not-found") console.error("[withdraw] deleteUser failed", error?.code);
  });

  return { ok: true };
});
