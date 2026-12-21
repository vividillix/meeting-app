import { startKakaoLogin } from "../features/auth/kakaoLogin";
import { KakaoBubbleIcon } from "./icons";

/** 카카오 로그인 버튼 (카카오 디자인 가이드: 노란 배경 + 말풍선 + 검정 글자) */
export default function KakaoLoginButton({ label = "카카오로 시작하기", returnTo, size = "lg" }) {
  return (
    <button
      type="button"
      className={`btn btn--kakao ${size === "lg" ? "btn--lg" : "btn--sm"}`}
      onClick={() => startKakaoLogin(returnTo)}
    >
      <KakaoBubbleIcon />
      {label}
    </button>
  );
}
