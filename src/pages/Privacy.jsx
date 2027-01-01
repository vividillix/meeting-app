import { useNavigate } from "react-router-dom";
import { ROUTES } from "../constants/routes";

// 개인정보 처리방침 — 카카오 로그인 도입(2026-12)에 맞춰 작성
const UPDATED_AT = "2026년 12월 16일";

export default function Privacy() {
  const nav = useNavigate();

  return (
    <div className="page privacy">
      <button type="button" className="back-btn" onClick={() => nav(ROUTES.HOME)}>
        ← 처음 화면
      </button>

      <header className="topbar">
        <h1 className="topbar__title">개인정보 처리방침</h1>
      </header>

      <section className="card privacy__body">
        <p>
          약속 잡기(이하 &quot;서비스&quot;)는 약속 날짜를 정하는 데 꼭 필요한 정보만 받고, 다른 목적으로 쓰지
          않아요.
        </p>

        <h2>1. 받는 정보</h2>
        <ul>
          <li>
            <b>카카오로 로그인한 경우</b>: 카카오 회원번호, 카카오 닉네임
            <br />
            (이메일·전화번호·친구 목록·프로필 사진은 받지 않아요)
          </li>
          <li>
            <b>모든 이용자</b>: 방에서 쓰는 닉네임, 고른 날짜, 닉네임으로 들어간 경우 비밀번호(복원할 수 없는
            형태로 바꿔 저장)
          </li>
        </ul>

        <h2>2. 쓰는 곳</h2>
        <ul>
          <li>카카오 회원번호: 어느 기기에서 열어도 같은 사람으로 알아보고, 내가 들어간 방 목록을 보여 주는 데</li>
          <li>카카오 닉네임: 방에 들어갈 때 닉네임 칸에 미리 채워 두는 데 (서버에 따로 저장하지 않아요)</li>
        </ul>

        <h2>3. 보관 기간</h2>
        <ul>
          <li>방과 그 안의 닉네임·날짜·비밀번호는 마지막 약속일로부터 3개월 뒤 자동으로 지워져요.</li>
          <li>방을 나가거나 내보내지면 그 방의 내 정보는 바로 지워져요.</li>
          <li>&quot;내 약속&quot; 목록(카카오 회원번호 + 방 목록)은 탈퇴할 때까지 보관해요.</li>
        </ul>

        <h2>4. 탈퇴 (연결 끊기)</h2>
        <p>
          카카오로 로그인한 상태에서 첫 화면 맨 아래 &quot;탈퇴&quot;를 누르면 카카오 연결 끊기, 내 약속 목록과
          계정 삭제가 바로 처리돼요. 방장인 방이 있으면 먼저 방장을 다른 참가자에게 넘기거나 방을 삭제해 주세요.
          방에 남긴 닉네임과 투표는 그 방이 자동 삭제될 때(마지막 약속일로부터 3개월) 함께 지워지고, 바로 지우려면
          탈퇴 전에 그 방에서 &quot;방 나가기&quot;를 하면 돼요.
        </p>

        <h2>5. 다른 곳에 주는 정보</h2>
        <p>
          제3자에게 주지 않아요. 데이터는 Google Firebase(데이터 저장)와 Vercel(사이트 운영)을 통해 처리돼요.
        </p>

        <h2>6. 문의</h2>
        <p>문의: 서비스 운영자 (연락처를 여기에 적어 주세요)</p>

        <p className="privacy__date">시행일: {UPDATED_AT}</p>
      </section>
    </div>
  );
}
