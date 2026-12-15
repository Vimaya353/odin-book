import bcrypt from 'bcryptjs';
import { faker } from '@faker-js/faker';
import { prisma } from './src/db.js';

async function main() {
  // Remove old fake users first, so you can run this many times
  await prisma.user.deleteMany({ where: { email: { endsWith: '@example.com' } } });

  const passwordHash = await bcrypt.hash('password123', 10);

  const guest = await prisma.user.create({
    data: {
      username: 'guest',
      email: 'guest@example.com',
      name: 'Guest',
      isGuest: true,
      passwordHash,
    },
  });

  const users = [];
  for (let i = 1; i <= 10; i++) {
    const user = await prisma.user.create({
      data: {
        username: `demo_user${i}`,
        email: `demo${i}@example.com`,
        name: faker.person.fullName().slice(0, 50),
        bio: faker.person.bio(),
        passwordHash,
        posts: {
          create: [
            { content: faker.lorem.sentence() },
            { content: faker.lorem.sentence() },
          ],
        },
      },
      include: { posts: true },
    });
    users.push(user);
  }

  for (const [i, user] of users.entries()) {
    const friend = users[(i + 1) % users.length];
    await prisma.like.create({ data: { userId: user.id, postId: friend.posts[0].id } });
    await prisma.comment.create({
      data: {
        content: faker.lorem.sentence(),
        authorId: user.id,
        postId: friend.posts[0].id,
      },
    });
  }

  // The guest follows 5 people, and 2 people ask to follow the guest
  await prisma.follow.createMany({
    data: [
      ...users.slice(0, 5).map((u) => ({
        followerId: guest.id,
        followingId: u.id,
        status: 'ACCEPTED',
      })),
      ...users.slice(5, 7).map((u) => ({ followerId: u.id, followingId: guest.id })),
    ],
  });

  console.log('Seeding done!');
}

try {
  await main();
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}