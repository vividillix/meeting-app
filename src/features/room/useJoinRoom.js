import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useFeedback } from "../../components/feedback/feedbackContext";
import { ROUTES } from "../../constants/routes";
import { ROOM_ERRORS, getRoomErrorMessage } from "../../constants/roomErrors";
import { ensureUser, isKakaoUser } from "../../lib/auth";
import { savedKakaoNickname } from "../auth/kakaoLogin";
import * as roomService from "../../services/roomService";

export function useJoinRoom() {
  const { id: roomId } = useParams();
  const nav = useNavigate();
  const { toast } = useFeedback();

  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState("new");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [kakao, setKakao] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);

      try {
        const [data, user] = await Promise.all([
          roomService.getRoomForJoin(roomId),
          ensureUser(),
        ]);
        if (cancelled) return;

        // reason: 이 브라우저가 이미 참가 중이면 입장 화면을 건너뜀
        if (roomService.getMemberName(data, user.uid)) {
          nav(ROUTES.room(roomId), { replace: true });
          return;
        }

        // 카카오 로그인 상태면 닉네임 칸에 카카오 닉네임을 미리 채움 (수정 가능)
        if (isKakaoUser(user)) {
          setKakao(true);
          setName((prev) => prev || savedKakaoNickname());
        }
        setRoom(data);
      } catch (error) {
        if (cancelled) return;

        // reason: 존재하지 않는 방은 NotFound 전용 화면으로 이동
        if (error.code === ROOM_ERRORS.ROOM_NOT_FOUND) {
          nav(ROUTES.NOT_FOUND);
          return;
        }

        toast(getRoomErrorMessage(error, "방 정보를 불러오지 못했어요"), { type: "error" });
        nav(ROUTES.HOME);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [roomId, nav, toast]);

  const enter = async () => {
    if (submitting) return;
    setSubmitting(true);

    try {
      await roomService.joinRoom({
        roomId,
        mode,
        name,
        password,
        room,
        kakao,
      });
      nav(ROUTES.room(roomId));
    } catch (error) {
      toast(getRoomErrorMessage(error, "입장에 실패했어요. 다시 시도해 주세요"), {
        type: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return {
    room,
    roomId,
    loading,
    mode,
    setMode,
    name,
    setName,
    password,
    setPassword,
    submitting,
    enter,
    kakao,
  };
}
