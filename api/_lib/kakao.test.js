import { afterEach, describe, expect, it, vi } from "vitest";
import { authorizeUrl, callbackUrlFor, fetchKakaoUser, isValidState, parseKakaoUser, unlinkKakaoUser } from "./kakao.js";

const config = { restKey: "rest-key", clientSecret: "secret" };

function fakeFetch(responses) {
  const calls = [];
  const impl = async (url, init) => {
    calls.push({ url, init });
    const [ok, body] = responses.shift();
    return { ok, status: ok ? 200 : 400, json: async () => body };
  };
  return { impl, calls };
}

describe("카카오 로그인 (서버)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("돌아올 주소: 배포는 https, 로컬은 http", () => {
    expect(callbackUrlFor({ headers: { host: "meeting-app-orpin.vercel.app", "x-forwarded-proto": "https" } })).toBe(
      "https://meeting-app-orpin.vercel.app/auth/kakao"
    );
    expect(callbackUrlFor({ headers: { host: "localhost:5173" } })).toBe("http://localhost:5173/auth/kakao");
  });

  it("state는 정해진 모양만, 로그인 주소에 키·돌아올 주소·state가 들어감", () => {
    expect(isValidState("abcDEF0123456789_-xy")).toBe(true);
    expect(isValidState("short")).toBe(false);
    expect(isValidState("bad state with spaces!!")).toBe(false);
    const url = new URL(authorizeUrl({ restKey: "k", redirectUri: "https://x.app/auth/kakao", state: "s".repeat(20) }));
    expect(url.searchParams.get("client_id")).toBe("k");
    expect(url.searchParams.get("redirect_uri")).toBe("https://x.app/auth/kakao");
    expect(url.searchParams.get("response_type")).toBe("code");
  });

  it("회원번호·닉네임 꺼내기, 회원번호가 없으면 실패", () => {
    expect(parseKakaoUser({ id: 123, kakao_account: { profile: { nickname: " 솔지 " } } })).toEqual({
      kakaoId: "123",
      nickname: "솔지",
    });
    expect(parseKakaoUser({ id: 5, properties: { nickname: "민수" } }).nickname).toBe("민수");
    expect(() => parseKakaoUser({})).toThrow();
  });

  it("인가 코드 → 토큰 → 사용자 정보 (클라이언트 시크릿 포함)", async () => {
    const { impl, calls } = fakeFetch([
      [true, { access_token: "AT" }],
      [true, { id: 42, kakao_account: { profile: { nickname: "하은" } } }],
    ]);
    const user = await fetchKakaoUser({ code: "C", redirectUri: "https://x.app/auth/kakao", config, fetchImpl: impl });
    expect(user).toEqual({ kakaoId: "42", nickname: "하은" });
    const form = new URLSearchParams(calls[0].init.body);
    expect(form.get("code")).toBe("C");
    expect(form.get("client_secret")).toBe("secret");
    expect(calls[1].init.headers.Authorization).toBe("Bearer AT");
  });

  it("카카오가 코드를 거절하면 KAKAO_LOGIN_FAILED", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { impl } = fakeFetch([[false, { error: "invalid_grant", error_code: "KOE320" }]]);
    await expect(
      fetchKakaoUser({ code: "C", redirectUri: "https://x.app/auth/kakao", config, fetchImpl: impl })
    ).rejects.toMatchObject({ code: "KAKAO_LOGIN_FAILED" });
  });

  it("탈퇴: Admin 키로 연결 끊기, 이미 끊긴 사용자(-101)는 성공으로 봄", async () => {
    const { impl, calls } = fakeFetch([[true, { id: 42 }]]);
    await unlinkKakaoUser({ kakaoId: "42", adminKey: "ADMIN", fetchImpl: impl });
    expect(calls[0].init.headers.Authorization).toBe("KakaoAK ADMIN");
    expect(new URLSearchParams(calls[0].init.body).get("target_id")).toBe("42");

    const already = fakeFetch([[false, { code: -101, msg: "NotRegisteredUserException" }]]);
    await expect(unlinkKakaoUser({ kakaoId: "42", adminKey: "A", fetchImpl: already.impl })).resolves.toBeUndefined();
  });

  it("탈퇴: 그 밖의 실패는 WITHDRAW_FAILED", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { impl } = fakeFetch([[false, { code: -401, msg: "wrong admin key" }]]);
    await expect(unlinkKakaoUser({ kakaoId: "42", adminKey: "A", fetchImpl: impl })).rejects.toMatchObject({
      code: "WITHDRAW_FAILED",
    });
  });
});
