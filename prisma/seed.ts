import { PrismaClient, ChannelType, User, Server } from '@prisma/client';
import { faker } from '@faker-js/faker';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // ─────────────────────────────
  // Clear previous data
  // ─────────────────────────────
  await prisma.message.deleteMany();
  await prisma.channel.deleteMany();
  await prisma.serverMember.deleteMany();
  await prisma.server.deleteMany();
  await prisma.user.deleteMany();

  // ─────────────────────────────
  // Create Jeff (dev user)
  // ─────────────────────────────
  const devUser = await prisma.user.create({
    data: {
      id: 'user_dev_001',
      email: 'dev@jeffvilla.com',
      username: 'Jeff Villa',
      password: 'password123',
      avatarUrl: faker.image.avatarGitHub(),
    },
  });

  console.log(`👨‍💻 Created dev user: ${devUser.username} (${devUser.id})`);

  // ─────────────────────────────
  // Create random users (with avatars)
  // ─────────────────────────────
  const users: User[] = [devUser];
  for (let i = 0; i < 50; i++) {
    const user = await prisma.user.create({
      data: {
        email: faker.internet.email(),
        username: faker.internet.displayName(),
        password: faker.internet.password(),
        avatarUrl:
          faker.helpers.maybe(() => faker.image.avatarGitHub(), {
            probability: 0.5,
          }) || faker.image.avatar(),
        status: faker.helpers.arrayElement(['online', 'offline', 'idle']),
      },
    });
    users.push(user);
  }

  console.log(`👥 Created ${users.length} users total`);

  // ─────────────────────────────
  // Create random servers
  // ─────────────────────────────
  const servers: Server[] = [];

  for (let i = 0; i < 25; i++) {
    const owner = faker.helpers.arrayElement(users);

    const randomMembers = faker.helpers.arrayElements(users, 10);
    const memberIds = new Set(randomMembers.map((u) => u.id));
    memberIds.add(devUser.id); // always add dev user
    memberIds.delete(owner.id); // prevent duplicate owner membership

    const server = await prisma.server.create({
      data: {
        name: `${faker.word.adjective()} ${faker.word.noun()}`,
        iconUrl: faker.image.avatarGitHub(),
        ownerId: owner.id,
        members: {
          create: Array.from(memberIds).map((userId) => ({ userId })),
        },
        channels: {
          create: [
            { name: 'general', type: ChannelType.TEXT },
            { name: 'memes', type: ChannelType.TEXT },
            { name: 'Voice Lounge', type: ChannelType.VOICE },
            { name: 'Raid Squad', type: ChannelType.VOICE },
          ],
        },
      },
      include: { channels: true },
    });

    servers.push(server);
  }

  console.log(`🏠 Created ${servers.length} random servers`);

  // ─────────────────────────────
  // Create Jeff’s Dev Server
  // ─────────────────────────────
  const devServer = await prisma.server.create({
    data: {
      id: 'server_dev_001',
      name: "Jeff's Dev Server",
      iconUrl: faker.image.avatarGitHub(),
      ownerId: devUser.id,
      members: {
        create: users
          .slice(0, 5)
          .filter((u) => u.id !== devUser.id)
          .map((u) => ({ userId: u.id })),
      },
      channels: {
        create: [
          { name: 'general', type: ChannelType.TEXT },
          { name: 'dev-chat', type: ChannelType.TEXT },
          { name: 'Voice Lounge', type: ChannelType.VOICE },
        ],
      },
    },
    include: { channels: true },
  });

  console.log(`🧩 Created Jeff’s Dev Server (${devServer.id})`);

  // ─────────────────────────────
  // Create messages in text channels
  // ─────────────────────────────
  const textChannels = await prisma.channel.findMany({
    where: { type: ChannelType.TEXT },
  });

  for (const ch of textChannels) {
    // random chatter
    for (let i = 0; i < 10; i++) {
      const author = faker.helpers.arrayElement(users);
      await prisma.message.create({
        data: {
          content: faker.lorem.sentence(),
          userId: author.id,
          channelId: ch.id,
        },
      });
    }

    // dev message
    await prisma.message.create({
      data: {
        content: 'Hey everyone! Jeff Villa here — just testing the chat 🚀',
        userId: devUser.id,
        channelId: ch.id,
      },
    });
  }

  console.log('💬 Seeded messages in text channels');
  console.log('✅ Seeding complete!');
}

// ─────────────────────────────
// Run main()
// ─────────────────────────────
main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
