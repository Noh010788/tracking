const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://issuetracker:issuetracker_pw@db:5432/issue_tracker',
});

module.exports = {
  pool,
};
