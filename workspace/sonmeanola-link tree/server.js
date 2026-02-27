require('dotenv').config({ path: '.env.local' });
const express = require('express');
const path = require('path');
const { Pool } = require('pg');
const { drizzle } = require('drizzle-orm/node-postgres');
const { eq, desc, asc, sql, and } = require('drizzle-orm');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const schema = require('./db/schema');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'linktree-secret-key-change-me';

// ─── Database ────────────────────────────────────────────────────
let db = null;
let pool = null;

const getDb = () => {
  if (db) return db;
  const DATABASE_URL = (process.env.DATABASE_URL || '').trim();
  if (!DATABASE_URL) throw new Error('DATABASE_URL not set');
  pool = new Pool({ connectionString: DATABASE_URL, ssl: { rejectUnauthorized: false } });
  db = drizzle(pool, { schema });
  return db;
};

// ─── Middleware ──────────────────────────────────────────────────
app.use(express.json());
app.use(express.static(path.join(__dirname)));

const authMiddleware = (req, res, next) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: '인증이 필요합니다' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: '유효하지 않은 토큰입니다' });
  }
};

const adminMiddleware = (req, res, next) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: '관리자 권한이 필요합니다' });
  next();
};

// ═══════════════════════════════════════════════════════════════
// AUTH API
// ═══════════════════════════════════════════════════════════════

app.post('/api/register', async (req, res) => {
  try {
    const { email, password, nickname } = req.body;
    if (!email || !password || !nickname) return res.status(400).json({ error: '모든 필드를 입력해주세요' });
    const d = getDb();
    const existing = await d.select().from(schema.linktreeUsers).where(eq(schema.linktreeUsers.email, email));
    if (existing.length > 0) return res.status(400).json({ error: '이미 등록된 이메일입니다' });
    const hashed = await bcrypt.hash(password, 10);
    const [user] = await d.insert(schema.linktreeUsers).values({ email, password: hashed, nickname, role: 'member' }).returning();
    const token = jwt.sign({ id: user.id, email: user.email, nickname: user.nickname, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ user: { id: user.id, email: user.email, nickname: user.nickname, role: user.role }, token });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: '이메일과 비밀번호를 입력해주세요' });
    const d = getDb();
    const [user] = await d.select().from(schema.linktreeUsers).where(eq(schema.linktreeUsers.email, email));
    if (!user) return res.status(401).json({ error: '이메일 또는 비밀번호가 올바르지 않습니다' });
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ error: '이메일 또는 비밀번호가 올바르지 않습니다' });
    const token = jwt.sign({ id: user.id, email: user.email, nickname: user.nickname, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ user: { id: user.id, email: user.email, nickname: user.nickname, role: user.role }, token });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/me', authMiddleware, (req, res) => {
  res.json({ user: req.user });
});

// ═══════════════════════════════════════════════════════════════
// LINKS API
// ═══════════════════════════════════════════════════════════════

app.get('/api/links', async (req, res) => {
  try {
    const d = getDb();
    const links = await d.select().from(schema.linktreeLinks).where(eq(schema.linktreeLinks.isActive, true)).orderBy(asc(schema.linktreeLinks.sortOrder));
    res.json(links);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/links/all', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const d = getDb();
    const links = await d.select().from(schema.linktreeLinks).orderBy(asc(schema.linktreeLinks.sortOrder));
    res.json(links);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/links', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { title, url, icon, category, sortOrder } = req.body;
    if (!title || !url) return res.status(400).json({ error: '제목과 URL을 입력해주세요' });
    const d = getDb();
    const [link] = await d.insert(schema.linktreeLinks).values({ title, url, icon, category, sortOrder: sortOrder || 0 }).returning();
    res.json(link);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/links/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const d = getDb();
    const [link] = await d.update(schema.linktreeLinks).set(req.body).where(eq(schema.linktreeLinks.id, Number(req.params.id))).returning();
    if (!link) return res.status(404).json({ error: '링크를 찾을 수 없습니다' });
    res.json(link);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/links/reorder', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { orders } = req.body; // [{ id, sortOrder }]
    const d = getDb();
    for (const o of orders) {
      await d.update(schema.linktreeLinks).set({ sortOrder: o.sortOrder }).where(eq(schema.linktreeLinks.id, o.id));
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/links/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const d = getDb();
    await d.delete(schema.linktreeLinks).where(eq(schema.linktreeLinks.id, Number(req.params.id)));
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════════════════════════
// QUOTES API
// ═══════════════════════════════════════════════════════════════

app.get('/api/quotes', async (req, res) => {
  try {
    const d = getDb();
    const quotes = await d.select().from(schema.linktreeQuotes).where(eq(schema.linktreeQuotes.isActive, true)).orderBy(asc(schema.linktreeQuotes.sortOrder));
    res.json(quotes);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/quotes', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { content, source, sortOrder } = req.body;
    if (!content) return res.status(400).json({ error: '내용을 입력해주세요' });
    const d = getDb();
    const [quote] = await d.insert(schema.linktreeQuotes).values({ content, source, sortOrder: sortOrder || 0 }).returning();
    res.json(quote);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/quotes/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const d = getDb();
    const [quote] = await d.update(schema.linktreeQuotes).set(req.body).where(eq(schema.linktreeQuotes.id, Number(req.params.id))).returning();
    if (!quote) return res.status(404).json({ error: '명언을 찾을 수 없습니다' });
    res.json(quote);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/quotes/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const d = getDb();
    await d.delete(schema.linktreeQuotes).where(eq(schema.linktreeQuotes.id, Number(req.params.id)));
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════════════════════════
// POSTS API (토론 게시판)
// ═══════════════════════════════════════════════════════════════

app.get('/api/posts', async (req, res) => {
  try {
    const d = getDb();
    const sort = req.query.sort || 'newest';
    let orderClause;
    if (sort === 'likes') orderClause = desc(schema.linktreePosts.likeCount);
    else if (sort === 'shares') orderClause = desc(schema.linktreePosts.shareCount);
    else orderClause = desc(schema.linktreePosts.createdAt);

    const posts = await d.select({
      id: schema.linktreePosts.id,
      authorId: schema.linktreePosts.authorId,
      title: schema.linktreePosts.title,
      content: schema.linktreePosts.content,
      likeCount: schema.linktreePosts.likeCount,
      shareCount: schema.linktreePosts.shareCount,
      replyCount: schema.linktreePosts.replyCount,
      createdAt: schema.linktreePosts.createdAt,
      authorNickname: schema.linktreeUsers.nickname,
      authorRole: schema.linktreeUsers.role,
    })
    .from(schema.linktreePosts)
    .leftJoin(schema.linktreeUsers, eq(schema.linktreePosts.authorId, schema.linktreeUsers.id))
    .orderBy(orderClause);

    res.json(posts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/posts/:id', async (req, res) => {
  try {
    const d = getDb();
    const [post] = await d.select({
      id: schema.linktreePosts.id,
      authorId: schema.linktreePosts.authorId,
      title: schema.linktreePosts.title,
      content: schema.linktreePosts.content,
      likeCount: schema.linktreePosts.likeCount,
      shareCount: schema.linktreePosts.shareCount,
      replyCount: schema.linktreePosts.replyCount,
      createdAt: schema.linktreePosts.createdAt,
      updatedAt: schema.linktreePosts.updatedAt,
      authorNickname: schema.linktreeUsers.nickname,
      authorRole: schema.linktreeUsers.role,
    })
    .from(schema.linktreePosts)
    .leftJoin(schema.linktreeUsers, eq(schema.linktreePosts.authorId, schema.linktreeUsers.id))
    .where(eq(schema.linktreePosts.id, Number(req.params.id)));

    if (!post) return res.status(404).json({ error: '게시글을 찾을 수 없습니다' });

    // Get replies
    const replies = await d.select({
      id: schema.linktreeReplies.id,
      postId: schema.linktreeReplies.postId,
      authorId: schema.linktreeReplies.authorId,
      content: schema.linktreeReplies.content,
      createdAt: schema.linktreeReplies.createdAt,
      authorNickname: schema.linktreeUsers.nickname,
      authorRole: schema.linktreeUsers.role,
    })
    .from(schema.linktreeReplies)
    .leftJoin(schema.linktreeUsers, eq(schema.linktreeReplies.authorId, schema.linktreeUsers.id))
    .where(eq(schema.linktreeReplies.postId, Number(req.params.id)))
    .orderBy(asc(schema.linktreeReplies.createdAt));

    // Get poll if exists
    const [poll] = await d.select().from(schema.linktreePolls).where(eq(schema.linktreePolls.postId, Number(req.params.id)));
    let pollData = null;
    if (poll) {
      const options = await d.select().from(schema.linktreePollOptions).where(eq(schema.linktreePollOptions.pollId, poll.id)).orderBy(asc(schema.linktreePollOptions.sortOrder));
      pollData = { ...poll, options };
    }

    res.json({ ...post, replies, poll: pollData });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/posts', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { title, content, poll } = req.body;
    if (!title || !content) return res.status(400).json({ error: '제목과 내용을 입력해주세요' });
    const d = getDb();
    const [post] = await d.insert(schema.linktreePosts).values({ authorId: req.user.id, title, content }).returning();

    // Create poll if provided
    if (poll && poll.question && poll.options?.length > 0) {
      const [createdPoll] = await d.insert(schema.linktreePolls).values({ postId: post.id, question: poll.question }).returning();
      for (let i = 0; i < poll.options.length; i++) {
        await d.insert(schema.linktreePollOptions).values({ pollId: createdPoll.id, label: poll.options[i], sortOrder: i });
      }
    }

    res.json(post);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/posts/:id', authMiddleware, async (req, res) => {
  try {
    const d = getDb();
    const [post] = await d.select().from(schema.linktreePosts).where(eq(schema.linktreePosts.id, Number(req.params.id)));
    if (!post) return res.status(404).json({ error: '게시글을 찾을 수 없습니다' });
    if (post.authorId !== req.user.id) return res.status(403).json({ error: '작성자만 수정할 수 있습니다' });
    const { title, content } = req.body;
    const [updated] = await d.update(schema.linktreePosts).set({ title, content, updatedAt: new Date() }).where(eq(schema.linktreePosts.id, Number(req.params.id))).returning();
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/posts/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const d = getDb();
    await d.delete(schema.linktreeReplies).where(eq(schema.linktreeReplies.postId, Number(req.params.id)));
    await d.delete(schema.linktreePostLikes).where(eq(schema.linktreePostLikes.postId, Number(req.params.id)));
    const [poll] = await d.select().from(schema.linktreePolls).where(eq(schema.linktreePolls.postId, Number(req.params.id)));
    if (poll) {
      await d.delete(schema.linktreePollVotes).where(eq(schema.linktreePollVotes.pollId, poll.id));
      await d.delete(schema.linktreePollOptions).where(eq(schema.linktreePollOptions.pollId, poll.id));
      await d.delete(schema.linktreePolls).where(eq(schema.linktreePolls.id, poll.id));
    }
    await d.delete(schema.linktreePosts).where(eq(schema.linktreePosts.id, Number(req.params.id)));
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Like toggle
app.post('/api/posts/:id/like', authMiddleware, async (req, res) => {
  try {
    const d = getDb();
    const postId = Number(req.params.id);
    const userId = req.user.id;
    const [existing] = await d.select().from(schema.linktreePostLikes).where(and(eq(schema.linktreePostLikes.postId, postId), eq(schema.linktreePostLikes.userId, userId)));
    if (existing) {
      await d.delete(schema.linktreePostLikes).where(eq(schema.linktreePostLikes.id, existing.id));
      await d.update(schema.linktreePosts).set({ likeCount: sql`${schema.linktreePosts.likeCount} - 1` }).where(eq(schema.linktreePosts.id, postId));
      res.json({ liked: false });
    } else {
      await d.insert(schema.linktreePostLikes).values({ postId, userId });
      await d.update(schema.linktreePosts).set({ likeCount: sql`${schema.linktreePosts.likeCount} + 1` }).where(eq(schema.linktreePosts.id, postId));
      res.json({ liked: true });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Share count increment
app.post('/api/posts/:id/share', async (req, res) => {
  try {
    const d = getDb();
    await d.update(schema.linktreePosts).set({ shareCount: sql`${schema.linktreePosts.shareCount} + 1` }).where(eq(schema.linktreePosts.id, Number(req.params.id)));
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════════════════════════
// REPLIES API
// ═══════════════════════════════════════════════════════════════

app.post('/api/posts/:id/replies', authMiddleware, async (req, res) => {
  try {
    const { content } = req.body;
    if (!content) return res.status(400).json({ error: '내용을 입력해주세요' });
    const d = getDb();
    const postId = Number(req.params.id);
    const [reply] = await d.insert(schema.linktreeReplies).values({ postId, authorId: req.user.id, content }).returning();
    await d.update(schema.linktreePosts).set({ replyCount: sql`${schema.linktreePosts.replyCount} + 1` }).where(eq(schema.linktreePosts.id, postId));
    res.json({ ...reply, authorNickname: req.user.nickname, authorRole: req.user.role });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/replies/:id', authMiddleware, async (req, res) => {
  try {
    const d = getDb();
    const [reply] = await d.select().from(schema.linktreeReplies).where(eq(schema.linktreeReplies.id, Number(req.params.id)));
    if (!reply) return res.status(404).json({ error: '댓글을 찾을 수 없습니다' });
    if (reply.authorId !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ error: '삭제 권한이 없습니다' });
    await d.delete(schema.linktreeReplies).where(eq(schema.linktreeReplies.id, Number(req.params.id)));
    await d.update(schema.linktreePosts).set({ replyCount: sql`${schema.linktreePosts.replyCount} - 1` }).where(eq(schema.linktreePosts.id, reply.postId));
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════════════════════════
// POLLS API
// ═══════════════════════════════════════════════════════════════

app.post('/api/polls/:pollId/vote', authMiddleware, async (req, res) => {
  try {
    const d = getDb();
    const pollId = Number(req.params.pollId);
    const { optionId } = req.body;
    const userId = req.user.id;

    const [existing] = await d.select().from(schema.linktreePollVotes).where(and(eq(schema.linktreePollVotes.pollId, pollId), eq(schema.linktreePollVotes.userId, userId)));
    if (existing) return res.status(400).json({ error: '이미 투표하셨습니다' });

    await d.insert(schema.linktreePollVotes).values({ pollId, optionId, userId });
    await d.update(schema.linktreePollOptions).set({ voteCount: sql`${schema.linktreePollOptions.voteCount} + 1` }).where(eq(schema.linktreePollOptions.id, optionId));

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/polls/:pollId/results', async (req, res) => {
  try {
    const d = getDb();
    const pollId = Number(req.params.pollId);
    const [poll] = await d.select().from(schema.linktreePolls).where(eq(schema.linktreePolls.id, pollId));
    if (!poll) return res.status(404).json({ error: '투표를 찾을 수 없습니다' });
    const options = await d.select().from(schema.linktreePollOptions).where(eq(schema.linktreePollOptions.pollId, pollId)).orderBy(asc(schema.linktreePollOptions.sortOrder));
    const totalVotes = options.reduce((sum, o) => sum + o.voteCount, 0);
    res.json({ ...poll, options, totalVotes });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════════════════════════
// MESSAGES API (문의)
// ═══════════════════════════════════════════════════════════════

app.post('/api/messages', async (req, res) => {
  try {
    const { name, message } = req.body;
    if (!message) return res.status(400).json({ error: '메시지를 입력해주세요' });
    const d = getDb();
    const [msg] = await d.insert(schema.linktreeMessages).values({ name: name || '익명', message }).returning();
    res.json(msg);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/messages', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const d = getDb();
    const messages = await d.select().from(schema.linktreeMessages).orderBy(desc(schema.linktreeMessages.createdAt));
    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════════════════════════
// DB SETUP & SEED
// ═══════════════════════════════════════════════════════════════

app.post('/api/setup', async (req, res) => {
  try {
    const d = getDb();

    // Create tables via raw SQL (fallback if drizzle-kit push not run)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS linktree_users (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        nickname VARCHAR(100) NOT NULL,
        role VARCHAR(20) DEFAULT 'member' NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS linktree_links (
        id SERIAL PRIMARY KEY,
        title VARCHAR(200) NOT NULL,
        url TEXT NOT NULL,
        icon VARCHAR(50),
        category VARCHAR(50),
        sort_order INTEGER DEFAULT 0 NOT NULL,
        is_active BOOLEAN DEFAULT TRUE NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS linktree_quotes (
        id SERIAL PRIMARY KEY,
        content TEXT NOT NULL,
        source VARCHAR(200),
        sort_order INTEGER DEFAULT 0 NOT NULL,
        is_active BOOLEAN DEFAULT TRUE NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS linktree_posts (
        id SERIAL PRIMARY KEY,
        author_id INTEGER NOT NULL,
        title VARCHAR(300) NOT NULL,
        content TEXT NOT NULL,
        like_count INTEGER DEFAULT 0 NOT NULL,
        share_count INTEGER DEFAULT 0 NOT NULL,
        reply_count INTEGER DEFAULT 0 NOT NULL,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS linktree_replies (
        id SERIAL PRIMARY KEY,
        post_id INTEGER NOT NULL,
        author_id INTEGER NOT NULL,
        content TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS linktree_post_likes (
        id SERIAL PRIMARY KEY,
        post_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS linktree_post_likes_unique ON linktree_post_likes(post_id, user_id);
      CREATE TABLE IF NOT EXISTS linktree_polls (
        id SERIAL PRIMARY KEY,
        post_id INTEGER NOT NULL,
        question VARCHAR(500) NOT NULL,
        is_active BOOLEAN DEFAULT TRUE NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS linktree_poll_options (
        id SERIAL PRIMARY KEY,
        poll_id INTEGER NOT NULL,
        label VARCHAR(200) NOT NULL,
        vote_count INTEGER DEFAULT 0 NOT NULL,
        sort_order INTEGER DEFAULT 0 NOT NULL
      );
      CREATE TABLE IF NOT EXISTS linktree_poll_votes (
        id SERIAL PRIMARY KEY,
        poll_id INTEGER NOT NULL,
        option_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS linktree_poll_votes_unique ON linktree_poll_votes(poll_id, user_id);
      CREATE TABLE IF NOT EXISTS linktree_messages (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100),
        message TEXT NOT NULL,
        is_read BOOLEAN DEFAULT FALSE NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);

    // Seed admin user
    const adminEmail = 'sms7404@gmail.com';
    const [existingAdmin] = await d.select().from(schema.linktreeUsers).where(eq(schema.linktreeUsers.email, adminEmail));
    if (!existingAdmin) {
      const hashed = await bcrypt.hash('admin1234', 10);
      await d.insert(schema.linktreeUsers).values({ email: adminEmail, password: hashed, nickname: '손문상', role: 'admin' });
    }

    // Seed default links
    const existingLinks = await d.select().from(schema.linktreeLinks);
    if (existingLinks.length === 0) {
      await d.insert(schema.linktreeLinks).values([
        { title: 'Instagram', url: 'https://instagram.com/sonmeanola', icon: '📸', category: 'SNS', sortOrder: 1 },
        { title: 'Threads', url: 'https://threads.net/@sonmeanola', icon: '🧵', category: 'SNS', sortOrder: 2 },
        { title: '이메일 보내기', url: 'mailto:sms7404@gmail.com', icon: '📧', category: '연락', sortOrder: 3 },
        { title: '전화하기', url: 'tel:010-2834-4778', icon: '📞', category: '연락', sortOrder: 4 },
      ]);
    }

    // Seed quotes
    const existingQuotes = await d.select().from(schema.linktreeQuotes);
    if (existingQuotes.length === 0) {
      await d.insert(schema.linktreeQuotes).values([
        { content: '늘 새로운 시도는 질문을 어떻게 바꾸었는가? 이다', source: '옵시디언', sortOrder: 1 },
        { content: '혁신은 본질을 파악하고, 나머지를 해체하고 하나씩 바꿔가며 다시 조립할 때 나온다', source: '옵시디언', sortOrder: 2 },
        { content: '실무 직원에게 최종 의사결정권을 주는 조직 문화', source: '옵시디언', sortOrder: 3 },
      ]);
    }

    // Seed forum posts from quotes
    const existingPosts = await d.select().from(schema.linktreePosts);
    if (existingPosts.length === 0) {
      const [admin] = await d.select().from(schema.linktreeUsers).where(eq(schema.linktreeUsers.role, 'admin'));
      if (admin) {
        const quotes = await d.select().from(schema.linktreeQuotes);
        for (const q of quotes) {
          await d.insert(schema.linktreePosts).values({
            authorId: admin.id,
            title: q.content,
            content: q.content,
          });
        }
      }
    }

    res.json({ success: true, message: '초기 설정 완료' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════════════════════════
// SPA Fallback
// ═══════════════════════════════════════════════════════════════

app.get('/{*splat}', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// ═══════════════════════════════════════════════════════════════
// Start
// ═══════════════════════════════════════════════════════════════

if (require.main === module) {
  app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
}

module.exports = app;
