import { useState } from "react";
import KakaoLoginButton from "../components/KakaoLoginButton";
import SecretInput from "../components/SecretInput";
import { NICKNAME_MAX_LENGTH } from "../constants/app";
import { ROUTES } from "../constants/routes";
import { useJoinRoom } from "../features/room/useJoinRoom";
import { isKakaoShareEnabled } from "../lib/kakao";
import { finalDateOf, memberNames, roundDates } from "../services/roomService";
import { formatMonthDay } from "../utils/date";

export default function Join() {
  const {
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
  } = useJoinRoom();
  // reason: 카카오 앱 설정(키)이 있을 때만 카카오 로그인을 먼저 보여 주고, 닉네임 입장은 접어 둠
  const kakaoAvailable = isKakaoShareEnabled();
  const [showNicknameForm, setShowNicknameForm] = useState(false);

  if (loading || !room) return <div className="loading">loading...</div>;

  const formOpen = kakao || !kakaoAvailable || showNicknameForm;
  // 카카오 로그인 상태의 신규 입장은 비밀번호가 필요 없음
  const needsPassword = !kakao || mode === "existing";
  let hint;
  if (kakao) {
    hint =
      mode === "new"
        ? "카카오 계정으로 들어가요. 비밀번호 없이 어느 기기에서든 이어서 써요"
        : "닉네임으로 들어갔던 방이라면, 한 번만 비밀번호를 넣어 카카오 계정에 연결해요";
  } else {
    hint =
      mode === "new"
        ? "다른 기기에서 다시 들어올 때 이 닉네임과 비밀번호를 써요"
        : "처음 입장할 때 정한 닉네임과 비밀번호를 입력해 주세요";
  }

  const dates = roundDates(room);
  const memberCount = memberNames(room).length;
  const finalDate = finalDateOf(room);

  const handleKeyDown = (e) => {
    if (e.key === "Enter") enter();
  };

  return (
    <div className="page page--center">
      <header className="topbar">
        <div>
          <h1 className="topbar__title">{room.title}</h1>
          <p className="topbar__meta">
            {dates.length > 0 &&
              `${formatMonthDay(dates[0])} – ${formatMonthDay(dates[dates.length - 1])} · `}
            {memberCount}/{room.maxPeople}명 참여 중
          </p>
        </div>
      </header>

      {finalDate && (
        <p className="notice notice--info">
          이 약속은 {formatMonthDay(finalDate)}로 확정됐어요. 들어가면 결과를 볼 수 있어요.
        </p>
      )}

      {!kakao && kakaoAvailable && (
        <section className="card form">
          <KakaoLoginButton returnTo={ROUTES.join(roomId)} />
          <p className="kakao-note">비밀번호 없이 들어가고, 다른 기기에서도 이어서 써요</p>
          {!showNicknameForm && (
            <button type="button" className="text-link" onClick={() => setShowNicknameForm(true)}>
              닉네임으로 들어가기
            </button>
          )}
        </section>
      )}

      {formOpen && (
        <section className="card form">
          <div className="card__head" style={{ marginBottom: 0 }}>
            <h2 className="card__title">{kakao ? "카카오로 입장" : "입장"}</h2>
          </div>

          <div className="segmented" role="group" aria-label="입장 방식">
            <button
              type="button"
              aria-pressed={mode === "new"}
              className={`segmented__item ${mode === "new" ? "segmented__item--active" : ""}`}
              onClick={() => setMode("new")}
            >
              신규
            </button>
            <button
              type="button"
              aria-pressed={mode === "existing"}
              className={`segmented__item ${mode === "existing" ? "segmented__item--active" : ""}`}
              onClick={() => setMode("existing")}
            >
              기존
            </button>
          </div>

          <p className="hint">
            {mode === "new" ? "새로 참여하는 멤버입니다" : "이미 참여한 멤버입니다"}
          </p>

          <input
            className="input"
            placeholder="닉네임"
            aria-label="닉네임"
            maxLength={NICKNAME_MAX_LENGTH}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={handleKeyDown}
          />

          {needsPassword && (
            <SecretInput
              className="input"
              placeholder="비밀번호"
              aria-label="비밀번호"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={handleKeyDown}
            />
          )}

          <p className="field__hint">{hint}</p>

          <button type="button" className="btn btn--lg" onClick={enter} disabled={submitting}>
            입장
          </button>
        </section>
      )}
    </div>
  );
}
