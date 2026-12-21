// GET /api/auth/start?state=… → 카카오 로그인 화면으로 이동
// reason: REST API 키를 화면 코드에 넣지 않으려고 서버가 대신 주소를 만들어 보냄
import { callbackUrlFor, isValidState, authorizeUrl, kakaoConfig } from "../_lib/kakao.js";

function redirect(res, location) {
  res.status(302);
  res.setHeader("Location", location);
  res.setHeader("Cache-Control", "no-store");
  return res.end();
}

export default function handler(req, res) {
  const query = req.query || {};
  let redirectUri;
  try {
    redirectUri = callbackUrlFor(req);
  } catch {
    return res.status(400).json({ code: "BAD_REQUEST", message: "잘못된 요청이에요" });
  }

  // 설정이 없거나 요청이 이상하면 로그인 화면(돌아올 주소)으로 에러와 함께 보냄
  if (!isValidState(query.state)) {
    return redirect(res, `${redirectUri}?error=invalid_request`);
  }

  try {
    const config = kakaoConfig();
    return redirect(res, authorizeUrl({ restKey: config.restKey, redirectUri, state: query.state }));
  } catch {
    return redirect(res, `${redirectUri}?error=not_configured`);
  }
}
