# 약속 잡기 (meeting-app)

방을 만들고 링크를 공유하면, 참가자들이 가능한 날짜에 투표하고 가장 많이 겹치는 날을 추천받는 웹 앱.

- 화면: React + Vite, Vercel 배포
- 데이터: Firebase Firestore (실시간 반영)
- 로그인: Firebase 익명 로그인 — 회원가입 없이 브라우저마다 보이지 않는 계정이 자동으로 생김
- 서버: Vercel 서버 함수(`api/`) — 방 생성·입장·강퇴·나가기, 비밀번호 확인

## 구조

```
src/pages            화면
src/features/room    화면별 상태 관리 훅
src/services         화면에서 쓰는 방 기능 (서버 호출·투표 저장·결과 계산)
src/repositories     Firestore 읽기 / 내 투표 저장
src/shared           브라우저와 서버가 같이 쓰는 입력 검사 규칙
src/lib              Firebase 초기화, 익명 로그인, 서버 호출
api/rooms/*.js       서버 함수: create, join, kick, leave
api/_lib             서버 공통 코드 (Admin SDK, 비밀번호 해시, 방 변경 계산)
firestore.rules      Firestore 보안 규칙 (Firebase 콘솔에 붙여 넣음)
scripts/             예전 데이터 이전 스크립트
```

## 보안 모델

- **링크 = 접근 권한.** 방 ID를 아는 사람만 그 방을 볼 수 있음. 방 ID는 추측하기 어려운 무작위 10자리.
- 참가자 정보는 방마다 따로 (닉네임 + 비밀번호). 같은 브라우저에서는 비밀번호 없이 다시 들어옴.
- 비밀번호는 서버에서만 해시(scrypt)로 저장·확인 (`roomSecrets` 컬렉션, 브라우저에서 접근 불가).
  같은 닉네임으로 10번 틀리면 10분 잠금.
- 브라우저가 Firestore에 직접 할 수 있는 일은 **방 하나 읽기**와 **내 투표 날짜 수정**뿐 (보안 규칙으로 강제).
  나머지는 서버가 로그인 토큰으로 본인·방장 여부를 확인한 뒤 처리.

## 처음 설정 / 배포 순서

1. **익명 로그인 켜기** — Firebase 콘솔 → Authentication → 시작하기 → Sign-in method → "익명" 사용 설정
2. **서비스 계정 키 만들기** — Firebase 콘솔 → 프로젝트 설정 → 서비스 계정 → "새 비공개 키 생성"
   → JSON 파일 다운로드. **이 파일은 비밀번호와 같으니 절대 커밋·공유하지 말 것**
3. **Vercel 환경변수** — Vercel 프로젝트 → Settings → Environment Variables
   - 이름 `FIREBASE_SERVICE_ACCOUNT`, 값: 받은 JSON 파일 내용 전체를 그대로 붙여 넣기
4. **로컬 설정** — 받은 JSON을 프로젝트 폴더에 `service-account.json`으로 저장하고 `.env.local` 파일 생성:
   ```
   GOOGLE_APPLICATION_CREDENTIALS=./service-account.json
   ```
   (`.gitignore`에 이미 등록돼 있음)
5. `npm install` → `npm test` → `npm run lint` → 배포 (git push)
6. **보안 규칙 게시** — Firebase 콘솔 → Firestore → 규칙 탭에 `firestore.rules` 내용을 붙여 넣고 게시
7. **예전 방 데이터 이전** (1회) — 평문 비밀번호를 해시로 옮기고 방 문서에서 지움
   ```
   npm run migrate:legacy -- --dry-run   # 바뀔 내용만 확인
   npm run migrate:legacy                # 실제 반영
   ```
   이전 후 예전 방 참가자는 입장 화면에서 "기존"으로 한 번 다시 로그인하면 됨.

> 5 → 6 → 7 순서를 지킬 것. 새 코드 배포 전에 규칙을 바꾸면 예전 코드가 동작하지 않고,
> 규칙을 바꾼 뒤 이전을 미루면 예전 방에서 투표가 막힘.

### 회차 기능(v2) 업데이트 순서

방 문서 구조가 `members` + `round` + `history`로 바뀌었어요. 아래 순서대로 진행:

1. `npm test` → `npm run lint` → 배포 (git push)
2. 배포 직후 `npm run migrate:legacy -- --dry-run` → `npm run migrate:legacy`
3. Firebase 콘솔에 새 `firestore.rules` 게시

> 새 규칙은 `round` 구조의 방에서만 투표를 허용하므로, 꼭 이전(2)을 마친 뒤 게시(3)할 것.
> 이전 전이라도 서버 함수는 예전 방을 열 때 자동으로 새 구조로 바꿔 줌.

## 카카오톡 공유 카드 — 1회 설정

키를 넣지 않으면 공유 버튼은 예전처럼 기기 공유창·링크 복사만 써요.

1. https://developers.kakao.com 로그인 → **앱 만들기** (이름: 약속 잡기)
2. **[앱] > [플랫폼 키] > [JavaScript 키]** 에서 키 복사
3. 같은 화면의 **JavaScript SDK 도메인**에 등록
   - `https://meeting-app-orpin.vercel.app`
   - `http://localhost:5173` (로컬 테스트용)
4. **[앱] > [제품 링크 관리] > [웹 도메인]** 에 `https://meeting-app-orpin.vercel.app` 등록
   (카드의 "투표하러 가기" 버튼이 이 주소로 열려요. 안 하면 버튼이 눌리지 않음)
5. 키 넣기
   - 로컬: `.env.local` 에 `VITE_KAKAO_JS_KEY=복사한키` 한 줄 추가 → `npm run dev` 다시 시작
   - 배포: Vercel → Settings → Environment Variables 에 `VITE_KAKAO_JS_KEY` 추가 → 다시 배포
     (`VITE_` 로 시작하는 값은 빌드할 때 들어가므로 추가 후 재배포 필요)

> JavaScript 키는 브라우저에 그대로 보이는 공개용 키라 숨길 필요는 없어요. 대신 3번 도메인 등록으로 다른 사이트에서 못 쓰게 막혀요.
> 카드 이미지는 `public/share/` 의 고정 이미지라서, 배포 전 로컬 테스트에서는 이미지가 비어 보일 수 있어요.

## 카카오 로그인 — 1회 설정

닉네임·비밀번호 방식은 그대로 있고, 카카오 로그인은 추가 기능이에요.
카카오로 로그인하면 비밀번호 없이 들어가고, 어느 기기에서든 같은 사람으로 알아보며 "내 약속"이 서버에 저장돼요.

1. Kakao Developers → 앱 → **[카카오 로그인] → [일반]**: 사용 설정 ON
2. **[앱] → [플랫폼 키] → [REST API 키]**
   - 리다이렉트 URI: `https://meeting-app-orpin.vercel.app/auth/kakao`, `http://localhost:5173/auth/kakao`
   - REST API 키와 클라이언트 시크릿 복사
3. **[카카오 로그인] → [동의항목]**: 닉네임만 필수 동의
4. 키 넣기 (`VITE_` 없이 — 서버에서만 씀, 클라이언트 시크릿은 절대 공유 금지)
   - `.env.local`: `KAKAO_REST_API_KEY=…`, `KAKAO_CLIENT_SECRET=…`
   - Vercel 환경변수에도 같은 이름으로 추가 → 다시 배포
5. **탈퇴용 Admin 키** — **[앱] → [플랫폼 키] → [Admin 키]** 복사 → `KAKAO_ADMIN_KEY`로 `.env.local`과 Vercel에 추가
   (탈퇴 시 서버가 카카오 연결을 끊는 데 씀. 모든 권한이 있는 키라 절대 공유·커밋 금지)
6. **보안 규칙 다시 게시** — `firestore.rules`에 `users/{uid}`(내 약속 목록, 본인만 읽기)가 추가됨
7. `src/pages/Privacy.jsx`의 "문의" 칸에 연락처 적기

> 로그인 처리: `api/auth/start`(카카오 로그인 화면으로 이동) → `/auth/kakao`(돌아오는 화면) → `api/auth/kakao`(카카오 확인 후 Firebase 로그인 토큰 발급, 계정 ID `kakao:<회원번호>`)
> 로그인 전에 이 기기에서 들어가 있던 방은 같은 닉네임으로 카카오 계정에 자동 연결돼요.
> 탈퇴(`api/auth/withdraw`): 방장인 방이 있으면 막음 → 카카오 연결 끊기 → 방과의 연결 해제 → 내 약속 목록·계정 삭제.
> 방장 넘기기(`api/rooms/transfer`): 방장이 참가자 "관리" → "방장 넘기기".

## 방 자동 삭제 (Firestore TTL) — 1회 설정

방과 비밀번호 문서에는 `expireAt`(삭제 예정 시각)이 저장돼요.
- 확정된 방: 확정일 + 3개월 / 확정 전 방: 마지막 후보 날짜 + 3개월

Google Cloud 콘솔에서 TTL 정책을 켜야 실제로 지워져요. (만료 후 보통 24시간 안에 삭제)
1. https://console.cloud.google.com/firestore/ttl 접속 → 프로젝트 `meeting-app-d749e` 선택
2. **정책 만들기** → 컬렉션 그룹 `rooms`, 타임스탬프 필드 `expireAt` → 만들기
3. 한 번 더 **정책 만들기** → 컬렉션 그룹 `roomSecrets`, 필드 `expireAt`

## 로컬 개발

```
npm run dev      # 화면 + 서버 함수(/api) 함께 실행 (.env.local 필요)
npm test
npm run lint
```
