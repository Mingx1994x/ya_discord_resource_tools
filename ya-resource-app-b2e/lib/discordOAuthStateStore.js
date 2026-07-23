import crypto from 'crypto';

const STATE_COOKIE_NAME = 'discord_oauth_state';
const STATE_COOKIE_MAX_AGE = 5 * 60 * 1000;

function getStateCookieOptions() {
  return {
    httpOnly: true,
    maxAge: STATE_COOKIE_MAX_AGE,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax'
  };
}

// passport-oauth2（passport-discord-auth 的底層）預設不會自動做 CSRF `state` 防護，
// 而內建的 state store 需要 express-session（req.session），這個專案刻意不用 session。
// 這裡改用一個短效 cookie 自己實作 state store，取得同等的 CSRF 防護。
const discordOAuthStateStore = {
  store: function (req, meta, callback) {
    const state = crypto.randomBytes(16).toString('hex');
    req.res.cookie(STATE_COOKIE_NAME, state, getStateCookieOptions());
    callback(null, state);
  },
  verify: function (req, providedState, callback) {
    const expectedState = req.cookies && req.cookies[STATE_COOKIE_NAME];
    req.res.clearCookie(STATE_COOKIE_NAME, getStateCookieOptions());

    if (!expectedState || expectedState !== providedState) {
      return callback(null, false, 'OAuth state mismatch');
    }

    callback(null, true);
  }
};

export default discordOAuthStateStore;
