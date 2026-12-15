import { Router } from 'express';
import bcrypt from 'bcryptjs';
import passport from '../passport.js';
import { prisma } from '../db.js';

const router = Router();

router.get('/login', (req, res) => {
  if (req.isAuthenticated()) return res.redirect('/');
  const error = req.query.error ? 'Wrong username or password' : null;
  res.render('login', { error });
});

router.post(
  '/login',
  passport.authenticate('local', {
    successRedirect: '/',
    failureRedirect: '/login?error=1',
  }),
);

router.get('/signup', (req, res) => {
  res.render('signup', { error: null, values: {} });
});

router.post('/signup', async (req, res, next) => {
  const name = String(req.body.name || '').trim();
  const username = String(req.body.username || '').trim().toLowerCase();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  const fail = (error) =>
    res.status(400).render('signup', { error, values: { name, username, email } });

  if (!name || name.length > 50) return fail('Name must be 1-50 characters');
  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    return fail('Username: 3-20 letters, numbers or _');
  }
  if (!/^\S+@\S+\.\S+$/.test(email)) return fail('Enter a real email address');
  if (password.length < 8 || password.length > 72) {
    return fail('Password must be 8-72 characters');
  }

  const taken = await prisma.user.findFirst({
    where: { OR: [{ username }, { email }] },
  });
  if (taken) return fail('That username or email is already used');

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: { name, username, email, passwordHash },
  });

  req.login(user, (err) => (err ? next(err) : res.redirect('/')));
});

router.post('/guest', async (req, res, next) => {
  const guest = await prisma.user.upsert({
    where: { username: 'guest' },
    update: {},
    create: {
      username: 'guest',
      email: 'guest@example.com',
      name: 'Guest',
      isGuest: true,
      // a random password nobody knows
      passwordHash: await bcrypt.hash(crypto.randomUUID(), 10),
    },
  });
  req.login(guest, (err) => (err ? next(err) : res.redirect('/')));
});

router.post('/logout', (req, res, next) => {
  req.logout((err) => (err ? next(err) : res.redirect('/login')));
});

export default router;