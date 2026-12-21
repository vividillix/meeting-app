import { FieldValue } from "firebase-admin/firestore";
import { ROOM_ERRORS, throwRoomError } from "../../src/constants/roomErrors.js";
import { isKakaoUid } from "../../src/shared/account.js";
import { isValidRoomId, validateCredentials } from "../../src/shared/roomRules.js";
import { adminDb } from "../_lib/firebaseAdmin.js";
import { createHandler, toFirestorePatch } from "../_lib/handler.js";
import { hashPassword, verifyPassword } from "../_lib/password.js";
import {
  failureState,
  isLocked,
  newSecretEntry,
  planJoinNew,
  planLogin,
} from "../_lib/roomPlans.js";
import { prepareRoom, roomRefs, secretMembersOf } from "../_lib/rooms.js";
import { addUserRoom } from "../_lib/userRooms.js";

const MERGE = { merge: true };

// 카카오 계정이면 비밀번호 없이(password = null) 들어옴
async function joinAsNew({ roomId, name, password, uid }) {
  const { roomRef, secretRef } = roomRefs(roomId);
  const kakao = isKakaoUid(uid);
  const hash = kakao ? null : await hashPassword(password);

  // reason: 읽기와 쓰기를 트랜잭션으로 묶어 동시 입장 시 닉네임 중복·인원 초과를 막음
  await adminDb.runTransaction(async (tx) => {
    const roomSnap = await tx.get(roomRef);
    const room = prepareRoom(tx, roomRef, roomSnap);

    const patch = planJoinNew({ room, name, uid, kakao });

    tx.set(roomRef, toFirestorePatch(patch), MERGE);
    // reason: 카카오 참가자는 비밀번호가 없음 → 혹시 남아 있던 같은 닉네임의 예전 비밀번호도 지움
    tx.set(
      secretRef,
      { members: { [name]: kakao ? FieldValue.delete() : newSecretEntry(hash) } },
      MERGE
    );
    addUserRoom(tx, uid, roomId);
  });
}

async function loginExisting({ roomId, name, password, uid }) {
  const { roomRef, secretRef } = roomRefs(roomId);

  const outcome = await adminDb.runTransaction(async (tx) => {
    const [roomSnap, secretSnap] = await tx.getAll(roomRef, secretRef);
    const room = prepareRoom(tx, roomRef, roomSnap);

    const patch = planLogin({ room, name, uid });

    const members = secretMembersOf(secretSnap);
    const entry = Object.prototype.hasOwnProperty.call(members, name) ? members[name] : null;
    if (!entry) {
      // 카카오로 들어간 참가자는 비밀번호가 없어서 닉네임 로그인 불가 → 카카오 로그인 안내
      throwRoomError(room.members?.[name]?.kakao ? ROOM_ERRORS.KAKAO_MEMBER : ROOM_ERRORS.USER_NOT_FOUND);
    }

    const now = Date.now();
    if (isLocked(entry, now)) throwRoomError(ROOM_ERRORS.TOO_MANY_ATTEMPTS);

    if (!(await verifyPassword(password, entry.hash))) {
      const { failCount, lockedUntil, locked } = failureState(entry, now);
      tx.set(secretRef, { members: { [name]: { failCount, lockedUntil } } }, MERGE);
      // reason: 트랜잭션 안에서 에러를 던지면 실패 횟수 기록도 취소되므로 결과만 반환
      return { ok: false, locked };
    }

    tx.set(secretRef, { members: { [name]: { failCount: 0, lockedUntil: 0 } } }, MERGE);
    tx.set(roomRef, toFirestorePatch(patch), MERGE);
    // 카카오 계정으로 기존 참가자 로그인 = 그 닉네임을 카카오 계정에 연결 → 다음부터 어디서든 자동
    addUserRoom(tx, uid, roomId);
    return { ok: true };
  });

  if (!outcome.ok) {
    throwRoomError(
      outcome.locked ? ROOM_ERRORS.TOO_MANY_ATTEMPTS : ROOM_ERRORS.WRONG_PASSWORD
    );
  }
}

export default createHandler(async ({ uid, body }) => {
  const { roomId, mode } = body;
  if (!isValidRoomId(roomId)) throwRoomError(ROOM_ERRORS.ROOM_NOT_FOUND);

  // 카카오 계정의 신규 입장만 비밀번호 없이. 기존 참가자 연결은 그 닉네임의 비밀번호가 필요
  const requirePassword = mode === "existing" || !isKakaoUid(uid);
  const { cleanName, cleanPw } = validateCredentials(body.name, body.password, { requirePassword });
  const args = { roomId, name: cleanName, password: cleanPw, uid };

  if (mode === "existing") {
    await loginExisting(args);
  } else {
    await joinAsNew(args);
  }

  return { name: cleanName };
});
