// POST /api/rooms/transfer { roomId, target } — 방장 넘기기 (방장만)
import { ROOM_ERRORS, throwRoomError } from "../../src/constants/roomErrors.js";
import { isValidRoomId } from "../../src/shared/roomRules.js";
import { adminDb } from "../_lib/firebaseAdmin.js";
import { createHandler } from "../_lib/handler.js";
import { planTransferHost } from "../_lib/roomPlans.js";
import { prepareRoom, roomRefs } from "../_lib/rooms.js";

export default createHandler(async ({ uid, body }) => {
  const { roomId, target } = body;
  if (!isValidRoomId(roomId)) throwRoomError(ROOM_ERRORS.ROOM_NOT_FOUND);
  if (typeof target !== "string" || !target) throwRoomError(ROOM_ERRORS.VALIDATION);

  const { roomRef } = roomRefs(roomId);

  await adminDb.runTransaction(async (tx) => {
    const roomSnap = await tx.get(roomRef);
    const room = prepareRoom(tx, roomRef, roomSnap);
    const patch = planTransferHost({ room, uid, target });
    tx.update(roomRef, patch);
  });

  return { hostId: target };
});
