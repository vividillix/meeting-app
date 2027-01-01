import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Avatar from "../components/Avatar";
import FinalizeSheet from "../components/FinalizeSheet";
import { useFeedback } from "../components/feedback/feedbackContext";
import { ChevronIcon, HomeIcon } from "../components/icons";
import MoreMenu from "../components/MoreMenu";
import ShareSheet from "../components/ShareSheet";
import { ROOM_RETENTION_MONTHS } from "../constants/limits";
import { ROUTES } from "../constants/routes";
import VoteCalendar from "../components/VoteCalendar";
import { useRoom } from "../features/room/useRoom";
import { isKakaoShareEnabled, preloadKakao } from "../lib/kakao";
import KakaoLoginButton from "../components/KakaoLoginButton";
import { startKakaoLogin } from "../features/auth/kakaoLogin";
import { useAuthUser } from "../features/auth/useAuthUser";
import { buildShareLink, roundLabel } from "../services/roomService";
import { buildAvatarColors } from "../utils/avatar";
import { activeQuickPick, QUICK_PICKS, quickPickDates } from "../utils/quickPick";
import { downloadIcs, googleCalendarUrl } from "../utils/calendarExport";
import { formatMonthDay, formatWeekday } from "../utils/date";

const MAX_STACK = 5;

// 가장 많이 겹치는 날들 (과반이 되는 날이 있으면 그중에서)
function getTopDates({ sorted, bestDates }) {
  if (bestDates.length > 0) return bestDates;
  if (sorted.length === 0) return [];
  const topCount = sorted[0][1];
  return sorted.filter(([, count]) => count === topCount).map(([date]) => date);
}

function shortDate(date) {
  return `${formatMonthDay(date).replace("월 ", "/").replace("일", "")}(${formatWeekday(date).slice(0, 1)})`;
}

function RecommendCard({ voteSummary, total, getParticipantsForDate, colors, pickedDate, onPick }) {
  const [showRanking, setShowRanking] = useState(false);
  const { sorted, bestDates } = voteSummary;

  if (sorted.length === 0) {
    return (
      <section className="card hero hero--empty">
        <div className="hero__label">추천 날짜</div>
        <div className="hero__date">아직 투표한 사람이 없어요</div>
        <p className="hero__desc">가능한 날을 골라 첫 투표를 해보세요</p>
      </section>
    );
  }

  // 과반이 되는 날이 없으면 가장 많이 겹치는 날을 대신 보여줌
  const hasMajority = bestDates.length > 0;
  const topDates = getTopDates(voteSummary);
  // reason: 동점 날짜 칩을 누르면 카드의 큰 날짜도 그 날로 바뀌게 함
  const date = topDates.includes(pickedDate) ? pickedDate : topDates[0];
  const people = getParticipantsForDate(date);
  const percent = total ? Math.round((people.length / total) * 100) : 0;
  const maxCount = sorted[0][1];

  return (
    <section className="card hero" aria-live="polite">
      <div className="hero__label">
        {hasMajority ? "지금 가장 많이 되는 날" : "아직 과반이 되는 날은 없어요 · 가장 많은 날"}
      </div>
      <div className="hero__date">
        {formatMonthDay(date)}
        <span className="hero__weekday">{formatWeekday(date)}</span>
      </div>
      <div className="hero__row">
        <span>
          <b>
            {total}명 중 {people.length}명
          </b>{" "}
          가능해요
        </span>
        <span className="avatar-stack">
          {people.slice(0, MAX_STACK).map((name) => (
            <Avatar key={name} name={name} color={colors.get(name)} />
          ))}
          {people.length > MAX_STACK && (
            <span className="avatar avatar-stack__more">+{people.length - MAX_STACK}</span>
          )}
        </span>
      </div>
      <div className="hero__bar">
        <div className="hero__bar-fill" style={{ width: `${percent}%` }} />
      </div>

      {topDates.length > 1 && (
        <div className="hero__ties">
          <span className="hero__ties-label">같은 인원 {topDates.length}일</span>
          <div className="chips">
            {topDates.map((d) => (
              <button
                key={d}
                type="button"
                className={`chip ${d === date ? "chip--active" : ""}`}
                aria-pressed={d === date}
                onClick={() => onPick(d)}
              >
                {shortDate(d)}
              </button>
            ))}
          </div>
        </div>
      )}

      <button
        type="button"
        className="hero__toggle"
        aria-expanded={showRanking}
        onClick={() => setShowRanking((v) => !v)}
      >
        전체 순위 {showRanking ? "접기" : "보기"} <ChevronIcon up={showRanking} />
      </button>

      {showRanking && (
        <ol className="ranking">
          {sorted.map(([d, count], index) => {
            // 같은 인원이면 같은 순위, 순위 글자는 그 그룹의 첫 줄에만
            const rank = sorted.findIndex(([, c]) => c === count) + 1;
            const showRank = index === 0 || sorted[index - 1][1] !== count;
            return (
              <li key={d}>
                <button
                  type="button"
                  className={`ranking__row ${d === pickedDate ? "ranking__row--active" : ""}`}
                  onClick={() => onPick(d)}
                >
                  <span className="ranking__rank">{showRank ? `${rank}위` : ""}</span>
                  <span className="ranking__date">{shortDate(d)}</span>
                  <span className="ranking__bar">
                    <span style={{ width: `${(count / maxCount) * 100}%` }} />
                  </span>
                  <span className="ranking__count">{count}명</span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

// 날짜가 확정된 방: 맨 위에 확정 카드
function FinalCard({ room, roomId, finalDate, total, getParticipantsForDate, colors }) {
  const people = getParticipantsForDate(finalDate);
  const calendarInfo = { title: room.title, date: finalDate, url: buildShareLink(roomId), uid: roomId };

  return (
    <section className="card hero hero--final" aria-live="polite">
      <div className="hero__label">확정된 약속</div>
      <div className="hero__date">
        {formatMonthDay(finalDate)}
        <span className="hero__weekday">{formatWeekday(finalDate)}</span>
      </div>
      <div className="hero__row">
        <span>
          <b>
            {total}명 중 {people.length}명
          </b>{" "}
          가능했어요
        </span>
        <span className="avatar-stack">
          {people.slice(0, MAX_STACK).map((name) => (
            <Avatar key={name} name={name} color={colors.get(name)} />
          ))}
          {people.length > MAX_STACK && (
            <span className="avatar avatar-stack__more">+{people.length - MAX_STACK}</span>
          )}
        </span>
      </div>

      <div className="hero__actions">
        <a
          className="btn btn--ghost hero__action"
          href={googleCalendarUrl(calendarInfo)}
          target="_blank"
          rel="noreferrer"
        >
          구글 캘린더에 추가
        </a>
        <button
          type="button"
          className="btn btn--ghost hero__action"
          onClick={() => downloadIcs(calendarInfo)}
        >
          다른 캘린더 (.ics)
        </button>
      </div>

      <p className="hero__notice">
        투표가 끝났어요. 마지막 약속일로부터 {ROOM_RETENTION_MONTHS}개월이 지나면 이 방은 자동으로
        사라져요. 다음 회차를 열면 기간이 연장돼요.
      </p>
    </section>
  );
}

// 지난 회차들의 확정일 (최근 회차가 위)
function HistoryCard({ history }) {
  if (!history?.length) return null;

  return (
    <section className="card">
      <div className="card__head">
        <h2 className="card__title">지난 약속</h2>
        <span className="card__sub">{history.length}번 만났어요</span>
      </div>
      <ul className="history">
        {[...history].reverse().map((item) => (
          <li key={item.no} className="history__item">
            <span className="history__label">{roundLabel(item)}</span>
            <span className="history__date">
              {item.finalDate
                ? `${formatMonthDay(item.finalDate)} (${formatWeekday(item.finalDate).slice(0, 1)})`
                : "확정일 없음"}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** 방장이 참가자를 눌렀을 때: 방장 넘기기 / 내보내기 */
function MemberSheet({ name, onTransfer, onKick, onClose }) {
  return (
    <div className="dialog-backdrop dialog-backdrop--bottom" onClick={onClose}>
      <div
        className="bottom-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="member-sheet-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="member-sheet-title" className="bottom-sheet__title">
          {name} 님
        </h2>
        <div className="sheet-actions">
          <button type="button" className="btn btn--ghost" onClick={onTransfer}>
            방장 넘기기
          </button>
          <button type="button" className="btn btn--danger-ghost" onClick={onKick}>
            내보내기
          </button>
        </div>
        <button type="button" className="text-link" onClick={onClose}>
          닫기
        </button>
      </div>
    </div>
  );
}

function ParticipantsCard({ room, votes, participants, session, isHost, busy, onManage, colors }) {
  const votedCount = participants.filter((name) => votes[name]?.dates?.length).length;

  return (
    <section className="card">
      <div className="card__head">
        <h2 className="card__title">참가자</h2>
        <span className="card__sub">
          {votedCount}명 투표 완료 · 최대 {room.maxPeople}명
        </span>
      </div>

      <div className="people">
        {participants.map((name) => {
          const voted = votes[name]?.dates?.length > 0;
          const isMe = name === session.name;
          const isHostName = name === room.hostId;

          let label;
          if (isHostName) {
            label = <span className="person__label">방장</span>;
          } else if (isHost) {
            label = (
              <button
                type="button"
                className="person__kick"
                onClick={() => onManage(name)}
                disabled={busy}
              >
                관리
              </button>
            );
          } else if (!voted) {
            label = <span className="person__label person__label--muted">아직</span>;
          } else {
            label = <span className="person__label" />;
          }

          return (
            <div key={name} className={`person ${voted ? "" : "person--waiting"}`}>
              <Avatar name={name} size="lg" color={colors.get(name)} />
              {voted && <span className="person__check" aria-label="투표 완료" />}
              <span className="person__name" title={name}>
                {name}
                {isMe ? " (나)" : ""}
              </span>
              {label}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function DateDetail({ date, participants, availableFor }) {
  if (!date) {
    return (
      <div className="detail">
        <span className="detail__hint">날짜를 누르면 그날 가능한 사람이 여기에 보여요</span>
      </div>
    );
  }

  const available = availableFor(date);

  return (
    <div className="detail">
      <b className="detail__title">
        {formatMonthDay(date)} ({formatWeekday(date).slice(0, 1)}) · {available.length}명 가능
      </b>
      <div className="tags">
        {participants.map((name) => (
          <span key={name} className={`tag ${available.includes(name) ? "" : "tag--no"}`}>
            {name}
          </span>
        ))}
      </div>
    </div>
  );
}

function FooterActions({ editing, hasVoted, dirty, saving, selectedCount, onSave, onEdit, onCancel }) {
  // 보기 모드: 저장된 투표가 있고 수정 중이 아님
  if (!editing) {
    return (
      <div className="footer-bar">
        <button type="button" className="btn btn--lg btn--ghost" onClick={onEdit}>
          투표 수정하기 <span className="btn__badge btn__badge--soft">{selectedCount}일 선택됨</span>
        </button>
      </div>
    );
  }

  let label;
  if (saving) {
    label = "저장 중...";
  } else if (selectedCount === 0 && !dirty) {
    label = "가능한 날을 골라주세요";
  } else {
    label = (
      <>
        투표 저장 <span className="btn__badge">{selectedCount}일 선택</span>
      </>
    );
  }

  // reason: 처음 투표할 때는 저장만, 수정할 때는 바꾸기 전으로 돌아갈 수 있게 취소도 둠
  return (
    <div className="footer-bar footer-bar--split">
      {hasVoted && (
        <button
          type="button"
          className="btn btn--lg btn--ghost footer-bar__cancel"
          onClick={onCancel}
          disabled={saving}
        >
          취소
        </button>
      )}
      <button type="button" className="btn btn--lg" onClick={onSave} disabled={saving || !dirty}>
        {label}
      </button>
    </div>
  );
}

// reason: 폰은 길게 눌러야 드래그가 시작돼서 안내 문구를 다르게 보여 줌
const IS_TOUCH =
  typeof window !== "undefined" && Boolean(window.matchMedia?.("(pointer: coarse)").matches);

/** 전체 · 주말만 · 평일만 · 전체 해제 */
function QuickPicks({ dates, selected, onPick }) {
  const active = activeQuickPick(dates, selected);
  // reason: 결과가 비거나 "전체"와 같은 버튼은 숨김 (예: 기간이 평일뿐이면 주말만·평일만 없음)
  const options = QUICK_PICKS.filter(({ key }) => {
    if (key !== "weekend" && key !== "weekday") return true;
    const picked = quickPickDates(dates, key);
    return picked.length > 0 && picked.length < dates.length;
  });

  return (
    <div className="quick-picks">
      <div className="quick-picks__row">
        {options.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            className={`pill-btn ${active === key ? "pill-btn--on" : ""}`}
            aria-pressed={active === key}
            disabled={key === "none" && selected.length === 0}
            onClick={() => onPick(quickPickDates(dates, key))}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="quick-picks__hint">
        {IS_TOUCH ? "날짜를 길게 누른 채로 끌면 여러 날을 한 번에 골라요" : "날짜를 누른 채로 끌면 여러 날을 한 번에 골라요"}
      </p>
    </div>
  );
}

const LINK_DISMISS_KEY = "meeting-app:kakao-link-dismissed";

function readDismissed() {
  try {
    return window.localStorage.getItem(LINK_DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * 닉네임으로 들어온 참가자에게: 카카오 계정에 연결하면 웹앱·다른 기기에서도 바로 들어옴.
 * 연결 = 카카오 로그인 (로그인할 때 이 기기에서 들어간 방을 같은 닉네임으로 옮겨 줌)
 */
function KakaoLinkBanner({ returnTo, onDismiss }) {
  return (
    <section className="kakao-link">
      <div className="kakao-link__text">
        <b>카카오 계정에 연결할까요?</b>
        <span>연결하면 홈 화면 앱·다른 기기에서도 이 방에 바로 들어와요</span>
      </div>
      <div className="kakao-link__actions">
        <KakaoLoginButton size="sm" label="카카오로 연결" returnTo={returnTo} />
        <button type="button" className="text-link" onClick={onDismiss}>
          다음에
        </button>
      </div>
    </section>
  );
}

const ANNOUNCE_MESSAGE = "카톡방에 새 투표를 알려주세요.";

export default function Room() {
  const {
    room,
    session,
    selected,
    dirty,
    hasVoted,
    editing,
    closed,
    finalDate,
    votes,
    dates,
    finalize,
    reopen,
    startEditing,
    cancelEditing,
    saving,
    busy,
    isHost,
    participants,
    voteSummary,
    toggleDate,
    setSelection,
    submitVote,
    kickUser,
    transferHost,
    leaveRoom,
    shareLink,
    shareKakao,
    getParticipantsForDate,
  } = useRoom();

  const nav = useNavigate();
  const { confirm, toast } = useFeedback();
  const { ready: authReady, isKakao } = useAuthUser();
  const [linkDismissed, setLinkDismissed] = useState(readDismissed);
  // 방장이 "관리"를 누른 참가자 닉네임 (방장 넘기기 / 내보내기 창)
  const [managing, setManaging] = useState(null);
  const [focusDate, setFocusDate] = useState(null);
  const [showFinalize, setShowFinalize] = useState(false);
  const location = useLocation();
  const announcedRef = useRef(false);
  // 공유 방법 고르는 창 (카카오 키가 있을 때만). { title, message } 또는 null
  // reason: 다음 회차를 막 열고 들어온 경우엔 처음부터 "투표가 열렸어요" 안내와 함께 띄움
  const [shareSheet, setShareSheet] = useState(() =>
    location.state?.announceRound && isKakaoShareEnabled() ? { announceRound: true } : null
  );

  useEffect(() => {
    preloadKakao();
  }, []);

  /**
   * 공유 열기. prompt가 있으면 "~했어요, 알려줄까요?" 안내와 함께 엶.
   * 카카오 키가 없으면 예전처럼 기기 공유창·링크 복사로 바로 감
   */
  const openShare = (prompt) => {
    if (isKakaoShareEnabled()) {
      setShareSheet(prompt || {});
      return;
    }
    if (!prompt) {
      shareLink();
      return;
    }
    confirm({ ...prompt, confirmText: "공유하기", cancelText: "나중에" }).then((ok) => {
      if (ok) shareLink();
    });
  };

  // reason: 다음 회차를 막 연 방장에게 링크를 다시 공유하라고 한 번 안내
  useEffect(() => {
    if (!room || announcedRef.current || !location.state?.announceRound) return;
    announcedRef.current = true;
    nav(location.pathname, { replace: true, state: null });

    // 카카오 공유창은 위에서 이미 열어 둠. 키가 없으면 예전처럼 안내 후 기기 공유
    if (isKakaoShareEnabled()) return;
    confirm({
      title: `${roundLabel(room.round)} 투표가 열렸어요`,
      message: ANNOUNCE_MESSAGE,
      confirmText: "공유하기",
      cancelText: "나중에",
    }).then((ok) => {
      if (ok) shareLink();
    });
  }, [room, location.state, location.pathname, nav, confirm, shareLink]);

  // 카카오 로그인(연결)을 마치고 돌아온 경우 한 번 알려 줌
  useEffect(() => {
    if (!location.state?.kakaoLoggedIn) return;
    nav(location.pathname, { replace: true, state: null });
    toast("카카오 계정에 연결했어요. 이제 어느 기기에서든 바로 들어와요");
  }, [location.state, location.pathname, nav, toast]);

  if (!room || !session) return <div className="loading">loading...</div>;

  const total = participants.length;
  // 한 번만 쓰는 약속에 "1회차"가 붙지 않게, 2회차부터 또는 제목을 정했을 때만 표시
  const showRoundLabel = (room.round?.no ?? 1) > 1 || !!room.round?.title;
  const colors = buildAvatarColors(participants);
  const detailDate =
    focusDate ?? finalDate ?? voteSummary.bestDates[0] ?? voteSummary.sorted[0]?.[0] ?? null;

  // reason: 저장 전에도 내가 고른 결과가 달력·명단에 바로 보이게 내 선택만 로컬 값으로 반영
  const availableFor = (date) => {
    const others = getParticipantsForDate(date).filter((name) => name !== session.name);
    if (!selected.includes(date)) return others;
    return participants.filter((name) => name === session.name || others.includes(name));
  };

  // reason: 저장 안 한 투표가 있으면 다른 화면으로 가기 전에 한 번 물어봄
  const leaveTo = async (path) => {
    if (dirty) {
      const ok = await confirm({
        title: "저장하지 않은 투표가 있어요",
        message: "이동하면 지금 고른 날짜가 저장되지 않아요.",
        confirmText: "이동",
      });
      if (!ok) return;
    }
    nav(path);
  };

  const goNextRound = () => leaveTo(ROUTES.nextRound(session.id));

  // 닉네임으로 들어온 사람만 카카오 연결 안내 (카카오 설정이 있을 때)
  const canLinkKakao = isKakaoShareEnabled() && authReady && !isKakao;
  const connectKakao = async () => {
    if (dirty) {
      const ok = await confirm({
        title: "저장하지 않은 투표가 있어요",
        message: "카카오 로그인 화면으로 가면 지금 고른 날짜가 저장되지 않아요.",
        confirmText: "이동",
      });
      if (!ok) return;
    }
    startKakaoLogin(ROUTES.room(session.id));
  };
  const dismissLink = () => {
    setLinkDismissed(true);
    try {
      window.localStorage.setItem(LINK_DISMISS_KEY, "1");
    } catch {
      // 저장 못 해도 이번에는 숨김
    }
  };

  const hostItems = closed
    ? [
        { label: "다음 회차 열기", onSelect: goNextRound },
        { label: "확정 취소", onSelect: reopen, disabled: busy },
      ]
    : [
        { label: "방 설정", onSelect: () => leaveTo(ROUTES.roomSettings(session.id)) },
        { label: "날짜 확정", onSelect: () => setShowFinalize(true), disabled: busy },
      ];

  const menuItems = [
    ...(isHost ? hostItems : []),
    ...(canLinkKakao ? [{ label: "카카오 계정에 연결", onSelect: connectKakao }] : []),
    { label: isHost ? "방 삭제" : "방 나가기", onSelect: leaveRoom, danger: true, disabled: busy },
  ];

  // 확정창 후보: 모든 날짜를 가능 인원 많은 순으로
  const candidates = dates
    .map((date) => [date, getParticipantsForDate(date).length])
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const notVoted = participants.filter((name) => !votes[name]?.dates?.length);

  const handleFinalize = async (date) => {
    if (await finalize(date)) {
      setShowFinalize(false);
      setFocusDate(null);
      openShare({
        title: "약속 날짜를 확정했어요",
        message: "카톡방에 확정된 날짜를 알려주세요.",
      });
    }
  };

  // 수정 모드면 내 투표를 바꾸고, 보기 모드면 그날 가능한 사람만 보여줌
  const handleDatePress = (date) => {
    if (editing) toggleDate(date);
    setFocusDate(date);
  };

  return (
    <div className="page page--with-footer">
      <header className="topbar topbar--room">
        <button type="button" className="icon-btn topbar__home" aria-label="홈으로" onClick={() => leaveTo(ROUTES.HOME)}>
          <HomeIcon />
        </button>
        <div className="topbar__text">
          <h1 className="topbar__title">{room.title}</h1>
          {dates.length > 0 && (
            <p className="topbar__meta">
              {showRoundLabel && <b className="topbar__round">{roundLabel(room.round)}</b>}
              {formatMonthDay(dates[0])} – {formatMonthDay(dates[dates.length - 1])}{" "}
              <span className="nowrap">· {total}명 참여 중</span>
            </p>
          )}
        </div>
        <div className="topbar__actions">
          <button type="button" className="pill-btn" onClick={() => openShare()}>
            공유
          </button>
          <MoreMenu items={menuItems} />
        </div>
      </header>

      {canLinkKakao && !linkDismissed && !dirty && (
        <KakaoLinkBanner returnTo={ROUTES.room(session.id)} onDismiss={dismissLink} />
      )}

      {closed ? (
        <FinalCard
          room={room}
          roomId={session.id}
          finalDate={finalDate}
          total={total}
          getParticipantsForDate={getParticipantsForDate}
          colors={colors}
        />
      ) : (
        <RecommendCard
          voteSummary={voteSummary}
          total={total}
          getParticipantsForDate={getParticipantsForDate}
          colors={colors}
          pickedDate={detailDate}
          onPick={setFocusDate}
        />
      )}

      <section className={`card ${editing ? "card--editing" : ""}`}>
        <div className="card__head">
          <h2 className="card__title">
            {editing ? "가능한 날을 눌러주세요" : closed ? "투표 결과" : "날짜별 가능 인원"}
          </h2>
          <span className="card__sub">
            {editing ? "진할수록 많이 가능" : "날짜를 누르면 명단이 보여요"}
          </span>
        </div>

        {editing && <QuickPicks dates={dates} selected={selected} onPick={setSelection} />}

        <VoteCalendar
          dates={dates}
          total={total}
          selected={selected}
          focusDate={detailDate}
          finalDate={finalDate}
          countFor={(date) => availableFor(date).length}
          onToggle={handleDatePress}
          selectable={editing}
          onSelect={setSelection}
        />

        <DateDetail date={detailDate} participants={participants} availableFor={availableFor} />
      </section>

      <ParticipantsCard
        room={room}
        votes={votes}
        participants={participants}
        session={session}
        isHost={isHost}
        busy={busy}
        onManage={setManaging}
        colors={colors}
      />

      <HistoryCard history={room.history} />

      {closed ? (
        <div className={`footer-bar ${isHost ? "footer-bar--split" : ""}`}>
          <button
            type="button"
            className={`btn btn--lg btn--ghost ${isHost ? "footer-bar__cancel footer-bar__new" : ""}`}
            onClick={() => leaveTo(ROUTES.CREATE)}
          >
            {isHost ? "새 약속" : "새 약속 만들기"}
          </button>
          {isHost && (
            <button type="button" className="btn btn--lg" onClick={goNextRound}>
              다음 회차 열기
            </button>
          )}
        </div>
      ) : (
        <FooterActions
          editing={editing}
          hasVoted={hasVoted}
          dirty={dirty}
          saving={saving}
          selectedCount={selected.length}
          onSave={submitVote}
          onEdit={startEditing}
          onCancel={cancelEditing}
        />
      )}

      {showFinalize && (
        <FinalizeSheet
          candidates={candidates}
          total={total}
          notVoted={notVoted}
          busy={busy}
          onConfirm={handleFinalize}
          onClose={() => setShowFinalize(false)}
        />
      )}

      {managing && (
        <MemberSheet
          name={managing}
          onTransfer={() => {
            setManaging(null);
            transferHost(managing);
          }}
          onKick={() => {
            setManaging(null);
            kickUser(managing);
          }}
          onClose={() => setManaging(null)}
        />
      )}

      {shareSheet && (
        <ShareSheet
          title={
            shareSheet.announceRound ? `${roundLabel(room.round)} 투표가 열렸어요` : shareSheet.title
          }
          message={shareSheet.announceRound ? ANNOUNCE_MESSAGE : shareSheet.message}
          onKakao={() => {
            setShareSheet(null);
            shareKakao();
          }}
          onOther={() => {
            setShareSheet(null);
            shareLink();
          }}
          onClose={() => setShareSheet(null)}
        />
      )}
    </div>
  );
}
