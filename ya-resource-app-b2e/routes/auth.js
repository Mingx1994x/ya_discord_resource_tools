import express from 'express';
import passport from 'passport';
import createError from 'http-errors';
import { COOKIE_NAME, signToken, getCookieOptions } from '../lib/jwt.js';
import requireAuth from '../middlewares/requireAuth.js';
import prisma from '../lib/prisma.js';
import { sendSuccess } from '../lib/response.js';

const router = express.Router();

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

router.get('/logout', function (req, res) {
  res.clearCookie(COOKIE_NAME, getCookieOptions());
  sendSuccess(res);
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
