import { Router } from 'express';
import { prisma } from '../db.js';
import { cleanUrl, goBack, toId, notFound, postInclude } from '../helpers.js';

const router = Router();

// The feed: my posts + posts from people I follow
router.get('/', async (req, res) => {
  const follows = await prisma.follow.findMany({
    where: { followerId: req.user.id, status: 'ACCEPTED' },
  });
  const ids = [req.user.id, ...follows.map((f) => f.followingId)];

  const posts = await prisma.post.findMany({
    where: { authorId: { in: ids } },
    include: postInclude,
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  res.render('feed', { posts });
});

router.post('/posts', async (req, res) => {
  const content = String(req.body.content || '').trim();
  if (content && content.length <= 500) {
    await prisma.post.create({
      data: {
        content,
        imageUrl: cleanUrl(req.body.imageUrl),
        authorId: req.user.id,
      },
    });
  }
  res.redirect('/');
});

router.get('/posts/:id', async (req, res) => {
  const post = await prisma.post.findUnique({
    where: { id: toId(req.params.id) },
    include: postInclude,
  });
  if (!post) throw notFound();
  res.render('post-page', { post });
});

router.post('/posts/:id/like', async (req, res) => {
  const postId = toId(req.params.id);
  const post = await prisma.post.findUnique({ where: { id: postId } });
  if (!post) throw notFound();

  const key = { userId_postId: { userId: req.user.id, postId } };
  const liked = await prisma.like.findUnique({ where: key });

  if (liked) {
    await prisma.like.deleteMany({ where: { userId: req.user.id, postId } });
  } else {
    await prisma.like.createMany({
      data: [{ userId: req.user.id, postId }],
      skipDuplicates: true,
    });
  }
  goBack(req, res);
});

router.post('/posts/:id/comments', async (req, res) => {
  const postId = toId(req.params.id);
  const post = await prisma.post.findUnique({ where: { id: postId } });
  if (!post) throw notFound();

  const content = String(req.body.content || '').trim();
  if (content && content.length <= 300) {
    await prisma.comment.create({
      data: { content, postId, authorId: req.user.id },
    });
  }
  goBack(req, res);
});

router.post('/posts/:id/delete', async (req, res) => {
  // deleteMany with authorId means you can only delete YOUR OWN post
  await prisma.post.deleteMany({
    where: { id: toId(req.params.id), authorId: req.user.id },
  });
  res.redirect('/');
});

export default router;