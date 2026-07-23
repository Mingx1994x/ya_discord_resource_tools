import passport from 'passport';
import { Strategy as DiscordStrategy } from 'passport-discord-auth';
import discordOAuthStateStore from '../lib/discordOAuthStateStore.js';
import { upsertDiscordUser } from '../lib/discordUserService.js';

passport.use(new DiscordStrategy({
  clientId: process.env.DISCORD_CLIENT_ID,
  clientSecret: process.env.DISCORD_CLIENT_SECRET,
  callbackUrl: process.env.DISCORD_CALLBACK_URL,
  scope: ['identify', 'email'],
  state: true,
  store: discordOAuthStateStore
}, function (accessToken, refreshToken, profile, done) {
  upsertDiscordUser(profile)
    .then(function (user) {
      done(null, user);
    })
    .catch(function (err) {
      done(err);
    });
}));

export default passport;
