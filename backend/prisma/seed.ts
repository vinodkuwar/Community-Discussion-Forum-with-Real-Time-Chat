import { PrismaClient, Role, RoomType, FlagStatus, NotificationType } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('Password123!', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@pulseforum.dev' },
    update: {},
    create: {
      email: 'admin@pulseforum.dev',
      username: 'alex_admin',
      displayName: 'Alex Mercer',
      passwordHash,
      bio: 'Community Administrator & Systems Architect.',
      role: Role.ADMIN,
    },
  });

  const mod = await prisma.user.upsert({
    where: { email: 'mod@pulseforum.dev' },
    update: {},
    create: {
      email: 'mod@pulseforum.dev',
      username: 'maya_mod',
      displayName: 'Maya Lin',
      passwordHash,
      bio: 'Community Moderator keeping discussions helpful and safe.',
      role: Role.MOD,
    },
  });

  const member1 = await prisma.user.upsert({
    where: { email: 'sam@pulseforum.dev' },
    update: {},
    create: {
      email: 'sam@pulseforum.dev',
      username: 'sam_dev',
      displayName: 'Samira Patel',
      passwordHash,
      bio: 'Full-stack TypeScript & PostgreSQL enthusiast.',
      role: Role.MEMBER,
    },
  });

  const member2 = await prisma.user.upsert({
    where: { email: 'liam@pulseforum.dev' },
    update: {},
    create: {
      email: 'liam@pulseforum.dev',
      username: 'liam_ux',
      displayName: 'Liam OConnor',
      passwordHash,
      bio: 'Product designer exploring real-time collaboration UX.',
      role: Role.MEMBER,
    },
  });

  const categoriesData = [
    { name: 'General Discussion', slug: 'general-discussion', description: 'Open conversations, introductions, and community news.', color: '#4f46e5' },
    { name: 'Engineering & Code', slug: 'engineering-code', description: 'Architecture, TypeScript, databases, and debugging.', color: '#0ea5e9' },
    { name: 'Product & Design', slug: 'product-design', description: 'UI/UX critiques, design systems, and workflows.', color: '#ec4899' },
    { name: 'Help & Q&A', slug: 'help-qa', description: 'Ask questions and get fast answers from peers.', color: '#10b981' },
    { name: 'Announcements', slug: 'announcements', description: 'Official updates from moderators and admins.', color: '#f59e0b' },
  ];

  const categories: Record<string, any> = {};
  for (const cat of categoriesData) {
    categories[cat.slug] = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {},
      create: cat,
    });
  }

  const tagNames = ['nextjs', 'nestjs', 'postgresql', 'socketio', 'typescript', 'ui-ux', 'security', 'performance'];
  const tags: Record<string, any> = {};
  for (const name of tagNames) {
    tags[name] = await prisma.tag.upsert({
      where: { slug: name },
      update: {},
      create: { name, slug: name },
    });
  }

  const existingPostCount = await prisma.post.count();
  if (existingPostCount === 0) {
    const post1 = await prisma.post.create({
      data: {
        title: 'Welcome to PulseForum — Real-Time Community Guidelines & Roadmap',
        slug: 'welcome-to-pulseforum-guidelines',
        content: 'Welcome everyone! PulseForum brings structured long-form discussions together with instant Socket.IO chat rooms and direct messaging.\n\nPlease introduce yourself in the comments or hop into #general in Real-Time Chat. Remember to tag your posts accurately and flag any spam so our moderators can review it promptly.',
        authorId: admin.id,
        categoryId: categories['announcements'].id,
        score: 4,
        viewCount: 142,
        isPinned: true,
        tags: {
          create: [{ tagId: tags['nextjs'].id }, { tagId: tags['socketio'].id }],
        },
      },
    });

    const post2 = await prisma.post.create({
      data: {
        title: 'Best practices for scaling Socket.IO presence with PostgreSQL fallback',
        slug: 'scaling-socketio-presence-postgresql',
        content: 'When building real-time chat inside a NestJS + Next.js stack, maintaining a single persistent Socket.IO connection per authenticated client avoids reconnect storms and duplicate listeners.\n\nWhat patterns have worked best for keeping typing indicators and room membership checks fast and reliable?',
        authorId: member1.id,
        categoryId: categories['engineering-code'].id,
        score: 3,
        viewCount: 89,
        tags: {
          create: [{ tagId: tags['nestjs'].id }, { tagId: tags['socketio'].id }, { tagId: tags['postgresql'].id }],
        },
      },
    });

    const post3 = await prisma.post.create({
      data: {
        title: 'Designing high-contrast SaaS cards for dense community feeds',
        slug: 'designing-high-contrast-saas-cards',
        content: 'Clean typography, consistent spacing, and clear vote/comment affordances make discussion feeds much easier to scan on both desktop and mobile.\n\nShare your favorite Tailwind layout tips below!',
        authorId: member2.id,
        categoryId: categories['product-design'].id,
        score: 2,
        viewCount: 64,
        tags: {
          create: [{ tagId: tags['ui-ux'].id }, { tagId: tags['typescript'].id }],
        },
      },
    });

    const post4 = await prisma.post.create({
      data: {
        title: 'How do I configure JWT guards for both HTTP REST and WebSockets?',
        slug: 'configure-jwt-guards-http-websockets',
        content: 'I want to share the same JWT secret and user lookup logic across REST controllers and Socket.IO gateways without exposing any credentials to the client. Any clean examples?',
        authorId: member2.id,
        categoryId: categories['help-qa'].id,
        score: 1,
        viewCount: 41,
        tags: {
          create: [{ tagId: tags['nestjs'].id }, { tagId: tags['security'].id }],
        },
      },
    });

    // Votes matching initial scores
    await prisma.vote.createMany({
      data: [
        { userId: admin.id, postId: post1.id, value: 1 },
        { userId: mod.id, postId: post1.id, value: 1 },
        { userId: member1.id, postId: post1.id, value: 1 },
        { userId: member2.id, postId: post1.id, value: 1 },
        { userId: admin.id, postId: post2.id, value: 1 },
        { userId: mod.id, postId: post2.id, value: 1 },
        { userId: member2.id, postId: post2.id, value: 1 },
        { userId: admin.id, postId: post3.id, value: 1 },
        { userId: member1.id, postId: post3.id, value: 1 },
        { userId: member1.id, postId: post4.id, value: 1 },
      ],
      skipDuplicates: true,
    });

    const c1 = await prisma.comment.create({
      data: {
        content: 'Excited to see real-time chat and structured threads in one place! @sam_dev check out the engineering category.',
        postId: post1.id,
        authorId: mod.id,
      },
    });

    await prisma.comment.create({
      data: {
        content: 'Thanks @maya_mod! Already posted a thread on Socket.IO patterns.',
        postId: post1.id,
        authorId: member1.id,
        parentId: c1.id,
      },
    });

    await prisma.comment.create({
      data: {
        content: 'A single SocketProvider at the app layout level + JWT handshake verification works really cleanly.',
        postId: post4.id,
        authorId: member1.id,
      },
    });

    await prisma.flag.create({
      data: {
        reason: 'Off-topic test report',
        details: 'Sample pending moderation report for moderator review demonstration.',
        status: FlagStatus.PENDING,
        reporterId: member2.id,
        postId: post3.id,
      },
    });

    await prisma.notification.create({
      data: {
        userId: member1.id,
        actorId: mod.id,
        type: NotificationType.MENTION,
        title: 'Maya Lin mentioned you',
        body: 'Mentioned you in "Welcome to PulseForum — Real-Time Community Guidelines & Roadmap"',
        link: `/posts/${post1.id}`,
      },
    });
  }

  // Seed default public chat channels
  const generalRoom = await prisma.room.upsert({
    where: { slug: 'general' },
    update: {},
    create: {
      name: 'general',
      slug: 'general',
      description: 'Main community lobby for real-time conversations.',
      type: RoomType.PUBLIC,
      createdById: admin.id,
    },
  });

  const techRoom = await prisma.room.upsert({
    where: { slug: 'tech-talk' },
    update: {},
    create: {
      name: 'tech-talk',
      slug: 'tech-talk',
      description: 'Live discussions on TypeScript, Next.js, NestJS, and databases.',
      type: RoomType.PUBLIC,
      createdById: admin.id,
    },
  });

  const helpRoom = await prisma.room.upsert({
    where: { slug: 'help-desk' },
    update: {},
    create: {
      name: 'help-desk',
      slug: 'help-desk',
      description: 'Quick peer help and debugging in real time.',
      type: RoomType.PUBLIC,
      createdById: mod.id,
    },
  });

  for (const u of [admin, mod, member1, member2]) {
    for (const r of [generalRoom, techRoom, helpRoom]) {
      await prisma.roomMember.upsert({
        where: { roomId_userId: { roomId: r.id, userId: u.id } },
        update: {},
        create: { roomId: r.id, userId: u.id, role: u.id === admin.id ? 'OWNER' : 'MEMBER' },
      });
    }
  }

  const msgCount = await prisma.message.count({ where: { roomId: generalRoom.id } });
  if (msgCount === 0) {
    await prisma.message.createMany({
      data: [
        { roomId: generalRoom.id, senderId: admin.id, content: 'Welcome to #general! All messages here are persisted in PostgreSQL.' },
        { roomId: generalRoom.id, senderId: mod.id, content: 'Hey everyone! Feel free to test real-time chat or direct messages anytime.' },
        { roomId: techRoom.id, senderId: member1.id, content: 'Anyone working on Socket.IO + Prisma right now?' },
      ],
    });
  }

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });