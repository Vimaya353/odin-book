import 'dotenv/config';
import path from 'node:path';
import express from 'express';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import pg from 'pg';
import passport from './passport.js';
import { requireLogin } from './middleware.js';
import { avatarFor } from './helpers.js';
import { prisma } from './db.js';
import authRoutes from './routes/auth.js';
import postRoutes from './routes/posts.js';
import userRoutes from './routes/users.js';

const app = express();
const PgSession = connectPgSimple(session);
const isProduction = process.env.NODE_ENV === 'production';

app.set('view engine', 'ejs');
app.set('views', path.join(import.meta.dirname, '..', 'views'));

// Hosting companies put a proxy in front of your app
if (isProduction) app.set('trust proxy', 1);

app.use(express.static(path.join(import.meta.dirname, '..', 'public')));
app.use(express.urlencoded({ extended: false }));

app.use(
  session({
    store: new PgSession({
      pool: new pg.Pool({ connectionString: process.env.DATABASE_URL }),
    }),
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      httpOnly: true,
      sameSite: 'lax', // other websites cannot submit forms as you
      secure: isProduction,
    },
  }),
);
app.use(passport.session());

// Things every page can use
app.use((req, res, next) => {
  res.locals.currentUser = req.user || null;
  res.locals.avatarFor = avatarFor;
  res.locals.path = req.path;
  next();
});

app.use(authRoutes); // login, signup, guest, logout (public)
app.use(requireLogin); // everything below needs login
// Number shown on the Requests menu link
app.use(async (req, res, next) => {
  res.locals.pendingCount = await prisma.follow.count({
    where: { followingId: req.user.id, status: 'PENDING' },
  });
  next();
});
app.use(postRoutes);
app.use(userRoutes);

app.use((req, res) => {
  res.status(404).render('error', { message: 'Page not found' });
});

app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).render('error', {
    message: status === 500 ? 'Something went wrong' : err.message,
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, (error) => {
  if (error) throw error;
  console.log(`Running on http://localhost:${PORT}`);
});