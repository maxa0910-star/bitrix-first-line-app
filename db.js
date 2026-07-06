const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, '..', 'tokens.sqlite'));

db.exec(`
  CREATE TABLE IF NOT EXISTS tokens (
    domain TEXT PRIMARY KEY,
    access_token TEXT NOT NULL,
    refresh_token TEXT NOT NULL,
    member_id TEXT,
    updated_at INTEGER
  )
`);

function saveTokens(domain, { access_token, refresh_token, member_id }) {
  db.prepare(`
    INSERT INTO tokens (domain, access_token, refresh_token, member_id, updated_at)
    VALUES (@domain, @access_token, @refresh_token, @member_id, @updated_at)
    ON CONFLICT(domain) DO UPDATE SET
      access_token = excluded.access_token,
      refresh_token = excluded.refresh_token,
      member_id = excluded.member_id,
      updated_at = excluded.updated_at
  `).run({ domain, access_token, refresh_token, member_id, updated_at: Date.now() });
}

function getTokens(domain) {
  return db.prepare(`SELECT * FROM tokens WHERE domain = ?`).get(domain);
}

function getAnyDomain() {
  // Удобно для одно-портального сценария (одна компания использует приложение)
  return db.prepare(`SELECT * FROM tokens ORDER BY updated_at DESC LIMIT 1`).get();
}

module.exports = { saveTokens, getTokens, getAnyDomain };
