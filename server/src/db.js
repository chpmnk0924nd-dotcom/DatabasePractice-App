const Database = require('better-sqlite3')

const db = new Database('database.db')

db.pragma('journal_mode = WAL')

db.exec(`
  CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    owner TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('planned', 'active', 'completed')),
    score INTEGER NOT NULL CHECK(score >= 0 AND score <= 100),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )
`)

const rowCount = db.prepare('SELECT COUNT(*) AS count FROM projects').get().count

if (rowCount === 0) {
  const seed = db.prepare(
    'INSERT INTO projects (name, owner, status, score) VALUES (@name, @owner, @status, @score)',
  )
  const insertMany = db.transaction((rows) => {
    for (const row of rows) {
      seed.run(row)
    }
  })

  insertMany([
    { name: 'Inventory Sync', owner: 'Nicho', status: 'active', score: 88 },
    { name: 'Client Reports', owner: 'Jules', status: 'planned', score: 63 },
    { name: 'Archive Cleanup', owner: 'Ravi', status: 'completed', score: 92 },
  ])
}

module.exports = db