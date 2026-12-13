import { useEffect } from "react";

const STEPS = [
  {
    title: "약속 만들기",
    body: "제목과 날짜 범위를 정하고, 내 닉네임으로 방을 만들어요.",
  },
  {
    title: "카톡으로 링크 보내기",
    body: "\"공유\"를 눌러 단톡방에 보내면, 친구들은 가입 없이 닉네임만 정하고 들어와요.",
  },
  {
    title: "되는 날 누르기",
    body: "달력에서 가능한 날을 고르고 저장해요. 진한 칸일수록 많이 되는 날이에요.",
    tip: "길게 누른 채 끌면 여러 날을 한 번에 · \"주말만\" \"평일만\"으로 빠르게",
  },
  {
    title: "방장이 날짜 확정",
    body: "확정되면 캘린더에 추가할 수 있어요. 다음에 또 만날 땐 \"다음 회차 열기\"로 같은 멤버와 다시 투표해요.",
  },
];

// 이미 홈 화면 앱으로 열었으면 "홈 화면에 추가" 안내는 숨김
function isStandalone() {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true
  );
}

/** 첫 화면 "사용법" — 아래에서 올라오는 설명창 */
export default function HowToSheet({ onClose }) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="dialog-backdrop dialog-backdrop--bottom" onClick={onClose}>
      <div
        className="bottom-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="howto-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="howto-title" className="bottom-sheet__title">
          이렇게 써요
        </h2>

        <ol className="howto">
          {STEPS.map((step, i) => (
            <li key={step.title} className="howto__step">
              <span className="howto__num" aria-hidden="true">
                {i + 1}
              </span>
              <div>
                <p className="howto__title">{step.title}</p>
                <p className="howto__body">{step.body}</p>
                {step.tip && <p className="howto__tip">{step.tip}</p>}
              </div>
            </li>
          ))}
        </ol>

        {!isStandalone() && (
          <p className="howto__install">
            <b>홈 화면에 추가하면 앱처럼 열 수 있어요.</b> 아이폰은 사파리 공유 버튼 → &quot;홈 화면에 추가&quot;,
            안드로이드는 크롬 메뉴 → &quot;홈 화면에 추가&quot;
          </p>
        )}

        <button type="button" className="btn btn--lg" onClick={onClose}>
          알겠어요
        </button>
      </div>
    </div>
  );
}
