import { Router } from 'express';
import { prisma } from '../db.js';
import { cleanUrl, goBack, toId, notFound, postInclude } from '../helpers.js';

const router = Router();

// Map of userId -> "PENDING" or "ACCEPTED" for the people I asked to follow
async function myFollows(userId) {
  const rows = await prisma.follow.findMany({ where: { followerId: userId } });
  return new Map(rows.map((row) => [row.followingId, row.status]));
}

router.get('/users', async (req, res) => {
  const users = await prisma.user.findMany({
    where: { id: { not: req.user.id } },
    orderBy: { name: 'asc' },
  });
  res.render('users', { users, follows: await myFollows(req.user.id) });
});

router.get('/users/:id', async (req, res) => {
  const profile = await prisma.user.findUnique({
    where: { id: toId(req.params.id) },
    include: {
      posts: { include: postInclude, orderBy: { createdAt: 'desc' } },
    },
  });
  if (!profile) throw notFound();

  const followerCount = await prisma.follow.count({
    where: { followingId: profile.id, status: 'ACCEPTED' },
  });
  const followingCount = await prisma.follow.count({
    where: { followerId: profile.id, status: 'ACCEPTED' },
  });

  res.render('profile', {
    profile,
    followerCount,
    followingCount,
    follows: await myFollows(req.user.id),
  });
});

// Send a follow request
router.post('/users/:id/follow', async (req, res) => {
  const followingId = toId(req.params.id);
  const target = await prisma.user.findUnique({ where: { id: followingId } });
  if (!target) throw notFound();

  if (followingId !== req.user.id) {
    await prisma.follow.createMany({
      data: [{ followerId: req.user.id, followingId }],
      skipDuplicates: true,
    });
  }
  goBack(req, res, '/users');
});

// Unfollow, or cancel a pending request
router.post('/users/:id/unfollow', async (req, res) => {
  await prisma.follow.deleteMany({
    where: { followerId: req.user.id, followingId: toId(req.params.id) },
  });
  goBack(req, res, '/users');
});

// Requests other people sent to me
router.get('/requests', async (req, res) => {
  const requests = await prisma.follow.findMany({
    where: { followingId: req.user.id, status: 'PENDING' },
    include: { follower: true },
    orderBy: { createdAt: 'desc' },
  });
  res.render('requests', { requests });
});

router.post('/requests/:followerId/accept', async (req, res) => {
  await prisma.follow.updateMany({
    where: { followerId: toId(req.params.followerId), followingId: req.user.id },
    data: { status: 'ACCEPTED' },
  });
  res.redirect('/requests');
});

router.post('/requests/:followerId/reject', async (req, res) => {
  await prisma.follow.deleteMany({
    where: { followerId: toId(req.params.followerId), followingId: req.user.id },
  });
  res.redirect('/requests');
});

router.get('/settings', (req, res) => {
  res.render('settings');
});

router.post('/settings', async (req, res) => {
  const name = String(req.body.name || '').trim();
  const bio = String(req.body.bio || '').trim();

  // The guest account is shared, so visitors cannot change it
  if (!req.user.isGuest && name && name.length <= 50 && bio.length <= 160) {
    await prisma.user.update({
      where: { id: req.user.id },
      data: { name, bio, avatarUrl: cleanUrl(req.body.avatarUrl) },
    });
  }
  res.redirect(`/users/${req.user.id}`);
});

export default router;