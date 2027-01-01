import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useFeedback } from "../components/feedback/feedbackContext";
import HowToSheet from "../components/HowToSheet";
import KakaoLoginButton from "../components/KakaoLoginButton";
import { ROUTES } from "../constants/routes";
import { useAuthUser } from "../features/auth/useAuthUser";
import { withdrawAccount } from "../features/auth/kakaoLogin";
import { getRoomErrorMessage } from "../constants/roomErrors";
import { useRecentRooms } from "../features/room/useRecentRooms";
import { logout } from "../lib/auth";
import { isKakaoShareEnabled } from "../lib/kakao";
import { parseRoomInput } from "../utils/recentRooms";

function AppMark() {
  return <img className="home-top__mark" src="/favicon.svg" alt="" width="34" height="34" />;
}

/** 카카오 로그인 상태 / 로그인 권유 */
function AccountCard({ isKakao, onLogout, onWithdraw }) {
  // reason: 로그인 상태는 "내 약속" 목록과 헷갈리지 않게 카드 없이 맨 아래 한 줄로
  if (isKakao) {
    return (
      <p className="account-line">
        카카오로 로그인됨 ·{" "}
        <button type="button" className="text-link" onClick={onLogout}>
          로그아웃
        </button>{" "}
        ·{" "}
        <button type="button" className="text-link" onClick={onWithdraw}>
          탈퇴
        </button>
      </p>
    );
  }

  if (!isKakaoShareEnabled()) return null;

  return (
    <div className="account-card">
      <p className="account-card__row">
        카카오로 로그인하면 폰을 바꾸거나 PC에서 열어도 내 약속이 그대로 보여요
      </p>
      <KakaoLoginButton size="sm" label="카카오로 로그인" returnTo="/" />
    </div>
  );
}

function RecentRooms({ loading, rooms, onOpen }) {
  if (!loading && rooms.length === 0) {
    return (
      <p className="recent-empty">
        아직 들어간 약속이 없어요. 새 약속을 만들거나 받은 링크로 들어가면 여기에 모여요.
      </p>
    );
  }

  return (
    <ul className="recent-list">
      {rooms.map((room) => (
        <li key={room.id}>
          <button type="button" className="recent-item" onClick={() => onOpen(room.id)}>
            <span className="recent-item__text">
              <b className="recent-item__title">{room.title || "이름 없는 약속"}</b>
              {room.detail && <span className="recent-item__detail">{room.detail}</span>}
            </span>
            {room.badge ? (
              <span className={`recent-badge recent-badge--${room.status}`}>{room.badge}</span>
            ) : (
              room.status === "loading" && <span className="recent-badge recent-badge--loading" aria-label="불러오는 중" />
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}

export default function Home() {
  const nav = useNavigate();
  const { toast, confirm } = useFeedback();
  const { user, isKakao } = useAuthUser();
  const { loading, rooms } = useRecentRooms(user, isKakao);
  const [input, setInput] = useState("");
  const [showHowTo, setShowHowTo] = useState(false);

  const joinRoom = () => {
    const roomId = parseRoomInput(input);
    if (!roomId) {
      toast("링크나 방 ID를 다시 확인해 주세요", { type: "error" });
      return;
    }
    nav(ROUTES.join(roomId));
  };

  return (
    <div className="page home">
      <header className="home-top">
        <div className="home-top__brand">
          <AppMark />
          약속 잡기
        </div>
        <button type="button" className="pill-btn" onClick={() => setShowHowTo(true)}>
          사용법
        </button>
      </header>

      <div className="home-hero">
        <h1 className="home-hero__title">
          링크 하나로
          <br />
          다 같이 되는 날 찾기
        </h1>
        <p className="home-hero__desc">가입 없이, 카톡으로 링크만 보내면 끝</p>
      </div>

      <button type="button" className="btn btn--lg" onClick={() => nav(ROUTES.CREATE)}>
        새 약속 만들기
      </button>

      <section className="home-section" aria-labelledby="recent-title">
        <div className="home-section__head">
          <h2 id="recent-title" className="home-section__title">
            내 약속
          </h2>
          <span className="home-section__sub">
            {isKakao ? "카카오 계정에 저장된 방" : "이 기기에서 들어간 방"}
          </span>
        </div>
        <RecentRooms loading={loading} rooms={rooms} onOpen={(id) => nav(ROUTES.join(id))} />
      </section>

      <section className="card home-join">
        <label className="field__label" htmlFor="home-room-id">
          받은 링크나 방 ID로 들어가기
        </label>
        <div className="join-inline">
          <input
            id="home-room-id"
            className="input"
            placeholder="링크 붙여넣기 또는 방 ID"
            autoCapitalize="off"
            autoCorrect="off"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") joinRoom();
            }}
          />
          <button type="button" className="btn btn--ghost" onClick={joinRoom} disabled={!input.trim()}>
            입장
          </button>
        </div>
      </section>

      <AccountCard
        isKakao={isKakao}
        onLogout={async () => {
          await logout();
          toast("로그아웃했어요");
        }}
        onWithdraw={async () => {
          const ok = await confirm({
            title: "탈퇴할까요?",
            message:
              "카카오 연결이 끊기고, 카카오 계정에 저장된 내 약속 목록이 지워져요. 방에 남긴 닉네임과 투표는 그 방이 자동 삭제될 때 함께 지워져요. 지금 바로 빼고 싶은 방은 먼저 '방 나가기'를 해 주세요.",
            confirmText: "탈퇴",
            danger: true,
          });
          if (!ok) return;
          try {
            await withdrawAccount();
            toast("탈퇴했어요. 그동안 이용해 주셔서 고마워요");
          } catch (error) {
            toast(getRoomErrorMessage(error, "탈퇴하지 못했어요. 잠시 후 다시 시도해 주세요"), {
              type: "error",
            });
          }
        }}
      />

      <footer className="home-footer">
        <Link to={ROUTES.PRIVACY}>개인정보 처리방침</Link>
      </footer>

      {showHowTo && <HowToSheet onClose={() => setShowHowTo(false)} />}
    </div>
  );
}
