import passport from 'passport';
import { Strategy as LocalStrategy } from 'passport-local';
import bcrypt from 'bcryptjs';
import { prisma } from './db.js';

passport.use(
  new LocalStrategy(async (username, password, done) => {
    try {
      const user = await prisma.user.findUnique({
        where: { username: username.trim().toLowerCase() },
      });
      if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
        return done(null, false, { message: 'Wrong username or password' });
      }
      return done(null, user);
    } catch (err) {
      return done(err);
    }
  }),
);

// What we save inside the session: only the user's id
passport.serializeUser((user, done) => done(null, user.id));

// On every request: turn the saved id back into a full user
passport.deserializeUser(async (id, done) => {
  try {
    const user = await prisma.user.findUnique({ where: { id } });
    done(null, user || false);
  } catch (err) {
    done(err);
  }
});

export default passport;