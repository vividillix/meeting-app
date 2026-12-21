// POST /api/auth/kakao { code, carryRoomIds? } → { token, nickname, carried }
// 카카오 인가 코드를 확인하고 Firebase 로그인 토큰(계정 ID "kakao:<회원번호>")을 발급.
// 로그인 전 익명 계정으로 이미 들어가 있던 방(carryRoomIds)은 카카오 계정에도 연결해 줌
import { ROOM_ERRORS, ROOM_ERROR_MESSAGES } from "../../src/constants/roomErrors.js";
import { kakaoUid } from "../../src/shared/account.js";
import { isValidRoomId } from "../../src/shared/roomRules.js";
import { adminAuth, adminDb } from "../_lib/firebaseAdmin.js";
import { parseBody, readOptionalUser, sendError } from "../_lib/handler.js";
import { callbackUrlFor, fetchKakaoUser, kakaoConfig } from "../_lib/kakao.js";
import { addUserRoom } from "../_lib/userRooms.js";

const MERGE = { merge: true };
const CARRY_MAX = 20;

/**
 * 익명 계정(anonUid)이 참가 중인 방을 카카오 계정(uid)에도 같은 닉네임으로 연결.
 * 방마다 따로 처리하고, 실패한 방은 건너뜀 (로그인 자체는 계속)
 */
async function carryMemberships(anonUid, uid, roomIds) {
  const ids = [...new Set(roomIds.filter(isValidRoomId))].slice(0, CARRY_MAX);

  const results = await Promise.all(
    ids.map((roomId) =>
      adminDb
        .runTransaction(async (tx) => {
          const roomRef = adminDb.collection("rooms").doc(roomId);
          const snap = await tx.get(roomRef);
          if (!snap.exists) return false;

          const room = snap.data();
          const name = room.memberUids?.[anonUid];
          if (!name || !room.members?.[name]) return false;
          // reason: 카카오 계정이 이미 이 방에 다른 닉네임으로 있으면 덮어쓰지 않음
          if (room.memberUids?.[uid] && room.memberUids[uid] !== name) return false;

          tx.set(roomRef, { memberUids: { [uid]: name } }, MERGE);
          addUserRoom(tx, uid, roomId);
          return true;
        })
        .catch((error) => {
          console.error("[kakao] carry failed", roomId, error?.message);
          return false;
        })
    )
  );

  return results.filter(Boolean).length;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ code: "METHOD_NOT_ALLOWED", message: "POST만 가능해요" });
  }

  try {
    const body = parseBody(req);
    const config = kakaoConfig();
    const { kakaoId, nickname } = await fetchKakaoUser({
      code: body.code,
      redirectUri: callbackUrlFor(req),
      config,
    });
    const uid = kakaoUid(kakaoId);

    let carried = 0;
    const current = await readOptionalUser(req);
    const wasAnonymous = current?.firebase?.sign_in_provider === "anonymous";
    if (wasAnonymous && current.uid !== uid && Array.isArray(body.carryRoomIds)) {
      carried = await carryMemberships(current.uid, uid, body.carryRoomIds);
    }

    const token = await adminAuth.createCustomToken(uid, { provider: "kakao" });
    return res.status(200).json({ token, nickname, carried });
  } catch (error) {
    // 우리가 정한 에러(ROOM_ERRORS)가 아니면 원인은 서버 로그에 남기고 화면엔 "로그인 실패"로
    if (!Object.values(ROOM_ERRORS).includes(error?.code)) {
      console.error("[kakao] login failed", error);
      const failed = new Error(ROOM_ERROR_MESSAGES[ROOM_ERRORS.KAKAO_LOGIN_FAILED]);
      failed.code = ROOM_ERRORS.KAKAO_LOGIN_FAILED;
      return sendError(res, failed);
    }
    return sendError(res, error);
  }
}
