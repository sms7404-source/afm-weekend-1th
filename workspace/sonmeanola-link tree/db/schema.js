const { pgTable, serial, varchar, text, integer, boolean, timestamp, uniqueIndex } = require('drizzle-orm/pg-core');

// ─── Users ─────────────────────────────────────────────────────────
const linktreeUsers = pgTable('linktree_users', {
  id:        serial('id').primaryKey(),
  email:     varchar('email', { length: 255 }).unique().notNull(),
  password:  varchar('password', { length: 255 }).notNull(),
  nickname:  varchar('nickname', { length: 100 }).notNull(),
  role:      varchar('role', { length: 20 }).default('member').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// ─── Links ─────────────────────────────────────────────────────────
const linktreeLinks = pgTable('linktree_links', {
  id:        serial('id').primaryKey(),
  title:     varchar('title', { length: 200 }).notNull(),
  url:       text('url').notNull(),
  icon:      varchar('icon', { length: 50 }),
  category:  varchar('category', { length: 50 }),
  sortOrder: integer('sort_order').default(0).notNull(),
  isActive:  boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// ─── Quotes ────────────────────────────────────────────────────────
const linktreeQuotes = pgTable('linktree_quotes', {
  id:        serial('id').primaryKey(),
  content:   text('content').notNull(),
  source:    varchar('source', { length: 200 }),
  sortOrder: integer('sort_order').default(0).notNull(),
  isActive:  boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// ─── Posts ──────────────────────────────────────────────────────────
const linktreePosts = pgTable('linktree_posts', {
  id:         serial('id').primaryKey(),
  authorId:   integer('author_id').notNull(),
  title:      varchar('title', { length: 300 }).notNull(),
  content:    text('content').notNull(),
  likeCount:  integer('like_count').default(0).notNull(),
  shareCount: integer('share_count').default(0).notNull(),
  replyCount: integer('reply_count').default(0).notNull(),
  createdAt:  timestamp('created_at').defaultNow(),
  updatedAt:  timestamp('updated_at').defaultNow(),
});

// ─── Replies ───────────────────────────────────────────────────────
const linktreeReplies = pgTable('linktree_replies', {
  id:        serial('id').primaryKey(),
  postId:    integer('post_id').notNull(),
  authorId:  integer('author_id').notNull(),
  content:   text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// ─── Post Likes ────────────────────────────────────────────────────
const linktreePostLikes = pgTable('linktree_post_likes', {
  id:        serial('id').primaryKey(),
  postId:    integer('post_id').notNull(),
  userId:    integer('user_id').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => [
  uniqueIndex('linktree_post_likes_unique').on(table.postId, table.userId),
]);

// ─── Polls ─────────────────────────────────────────────────────────
const linktreePolls = pgTable('linktree_polls', {
  id:        serial('id').primaryKey(),
  postId:    integer('post_id').notNull(),
  question:  varchar('question', { length: 500 }).notNull(),
  isActive:  boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

const linktreePollOptions = pgTable('linktree_poll_options', {
  id:        serial('id').primaryKey(),
  pollId:    integer('poll_id').notNull(),
  label:     varchar('label', { length: 200 }).notNull(),
  voteCount: integer('vote_count').default(0).notNull(),
  sortOrder: integer('sort_order').default(0).notNull(),
});

const linktreePollVotes = pgTable('linktree_poll_votes', {
  id:        serial('id').primaryKey(),
  pollId:    integer('poll_id').notNull(),
  optionId:  integer('option_id').notNull(),
  userId:    integer('user_id').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => [
  uniqueIndex('linktree_poll_votes_unique').on(table.pollId, table.userId),
]);

// ─── Messages (문의 폼) ───────────────────────────────────────────
const linktreeMessages = pgTable('linktree_messages', {
  id:        serial('id').primaryKey(),
  name:      varchar('name', { length: 100 }),
  message:   text('message').notNull(),
  isRead:    boolean('is_read').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

module.exports = {
  linktreeUsers,
  linktreeLinks,
  linktreeQuotes,
  linktreePosts,
  linktreeReplies,
  linktreePostLikes,
  linktreePolls,
  linktreePollOptions,
  linktreePollVotes,
  linktreeMessages,
};
