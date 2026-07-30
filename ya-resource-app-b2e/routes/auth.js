import express from 'express';
import passport from 'passport';
import createError from 'http-errors';
import { COOKIE_NAME, signToken, getCookieOptions } from '../lib/jwt.js';
import requireAuth from '../middlewares/requireAuth.js';
import prisma from '../lib/prisma.js';
import { sendSuccess } from '../lib/response.js';
import { registry } from '../openapi/registry.js';
import { UserSuccessResponseSchema, NoDataSuccessResponseSchema, FailedResponseSchema } from '../openapi/schemas.js';

const router = express.Router();

registry.registerPath({
  method: 'get',
  path: '/auth/discord',
  tags: ['Auth'],
  summary: '導向 Discord OAuth 登入頁',
  description: '此端點僅供瀏覽器導向使用，Swagger UI 的 Try it out 無法完成真實登入流程。',
  responses: {
    302: { description: '導向 Discord 授權頁面' }
  }
});

registry.registerPath({
  method: 'get',
  path: '/auth/discord/callback',
  tags: ['Auth'],
  summary: 'Discord OAuth 回呼：驗證授權結果、簽發 JWT cookie 後導回前端',
  description: '此端點僅供瀏覽器導向使用，Swagger UI 的 Try it out 無法完成真實登入流程。',
  responses: {
    302: { description: '成功則帶著 httpOnly JWT cookie 導回 REDIRECT_URL；失敗則導回 /' }
  }
});

router.get('/discord', passport.authenticate('discord', { session: false }));

router.get('/discord/callback',
  passport.authenticate('discord', { session: false, failureRedirect: '/' }),
  function (req, res, next) {
    try {
      const token = signToken({
        sub: req.user.id,
        discordId: req.user.discordId,
        username: req.user.username
      });
      res.cookie(COOKIE_NAME, token, getCookieOptions());
      res.redirect(process.env.REDIRECT_URL);
    } catch (err) {
      next(err);
    }
  }
);

registry.registerPath({
  method: 'get',
  path: '/auth/logout',
  tags: ['Auth'],
  summary: '登出：清除 httpOnly JWT cookie',
  responses: {
    200: { description: '登出成功（無回傳資料）', content: { 'application/json': { schema: NoDataSuccessResponseSchema } } }
  }
});

router.get('/logout', function (req, res) {
  res.clearCookie(COOKIE_NAME, getCookieOptions());
  sendSuccess(res);
});

registry.registerPath({
  method: 'get',
  path: '/auth/me',
  tags: ['Auth'],
  summary: '取得目前登入使用者的資料',
  security: [{ cookieAuth: [] }],
  responses: {
    200: { description: '成功', content: { 'application/json': { schema: UserSuccessResponseSchema } } },
    401: { description: '未登入', content: { 'application/json': { schema: FailedResponseSchema } } },
    404: { description: '使用者不存在', content: { 'application/json': { schema: FailedResponseSchema } } }
  }
});

router.get('/me', requireAuth, function (req, res, next) {
  prisma.user.findUnique({ where: { id: req.user.sub } })
    .then(function (user) {
      if (!user) return next(createError(404, 'User not found'));
      sendSuccess(res, { user: user });
    })
    .catch(next);
});

export default router;
