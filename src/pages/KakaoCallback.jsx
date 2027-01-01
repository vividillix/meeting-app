import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ROUTES } from "../constants/routes";
import { completeKakaoLogin } from "../features/auth/kakaoLogin";

/** 카카오가 로그인 후 돌려보내는 화면 (/auth/kakao) */
export default function KakaoCallback() {
  const location = useLocation();
  const nav = useNavigate();
  const [error, setError] = useState("");
  const startedRef = useRef(false);

  useEffect(() => {
    // reason: 개발 모드에서 화면이 두 번 그려져도 한 번만 처리 (인가 코드는 한 번만 쓸 수 있음)
    if (startedRef.current) return;
    startedRef.current = true;

    completeKakaoLogin(location.search)
      .then((returnTo) => nav(returnTo, { replace: true, state: { kakaoLoggedIn: true } }))
      .catch((err) => setError(err?.message || "카카오 로그인에 실패했어요. 다시 시도해 주세요"));
  }, [location.search, nav]);

  if (!error) {
    return <div className="loading">카카오 로그인 중...</div>;
  }

  return (
    <div className="page page--center">
      <section className="card empty-state">
        <p className="empty-state__title">로그인하지 못했어요</p>
        <p className="field__hint" style={{ margin: "0.5rem 0 1rem", wordBreak: "keep-all" }}>
          {error}
        </p>
        <button type="button" className="btn" onClick={() => nav(ROUTES.HOME, { replace: true })}>
          처음 화면으로
        </button>
      </section>
    </div>
  );
}
