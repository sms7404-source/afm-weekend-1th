require('dotenv').config({ path: '.env.local' });

module.exports = {
  schema: './db/schema.js',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: (process.env.DATABASE_URL || '').trim(),
  },
};
