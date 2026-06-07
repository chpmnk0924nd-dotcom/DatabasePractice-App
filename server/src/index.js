require('dotenv').config()
const cors = require('cors')
const express = require('express')
const db = require('./db')
const {
  initializeSqlLab,
  resetSqlLab,
  runSqlStatement,
  getSqlLabSnapshot,
  getEntireDatabaseSnapshot,
} = require('./sqlLab')

const app = express()
const port = Number(process.env.PORT || 4000)
const clientOrigin = process.env.CLIENT_ORIGIN || '*'

app.use(cors({ origin: clientOrigin }))
app.use(express.json())
initializeSqlLab()

app.get('/health', (_req, res) => {
  res.json({ ok: true })
})

app.get('/api/projects', (req, res) => {
  const query = String(req.query.query || '').trim()

  if (query) {
    const rows = db
      .prepare(
        `SELECT id, name, owner, status, score, created_at
         FROM projects
         WHERE name LIKE ? OR owner LIKE ?
         ORDER BY id DESC`,
      )
      .all(`%${query}%`, `%${query}%`)

    return res.json(rows)
  }

  const rows = db
    .prepare('SELECT id, name, owner, status, score, created_at FROM projects ORDER BY id DESC')
    .all()
  return res.json(rows)
})

app.post('/api/projects', (req, res) => {
  const { name, owner, status, score } = req.body

  if (!name || !owner || !status || Number.isNaN(Number(score))) {
    return res.status(400).json({ message: 'Missing or invalid fields' })
  }

  const safeScore = Number(score)
  if (safeScore < 0 || safeScore > 100) {
    return res.status(400).json({ message: 'Score must be between 0 and 100' })
  }

  const result = db
    .prepare(
      'INSERT INTO projects (name, owner, status, score) VALUES (@name, @owner, @status, @score)',
    )
    .run({ name, owner, status, score: safeScore })

  const created = db
    .prepare('SELECT id, name, owner, status, score, created_at FROM projects WHERE id = ?')
    .get(result.lastInsertRowid)

  return res.status(201).json(created)
})

app.put('/api/projects/:id', (req, res) => {
  const id = Number(req.params.id)
  const { name, owner, status, score } = req.body

  if (!Number.isInteger(id)) {
    return res.status(400).json({ message: 'Invalid id' })
  }

  if (!name || !owner || !status || Number.isNaN(Number(score))) {
    return res.status(400).json({ message: 'Missing or invalid fields' })
  }

  const safeScore = Number(score)
  if (safeScore < 0 || safeScore > 100) {
    return res.status(400).json({ message: 'Score must be between 0 and 100' })
  }

  const result = db
    .prepare(
      `UPDATE projects
       SET name = @name, owner = @owner, status = @status, score = @score
       WHERE id = @id`,
    )
    .run({ id, name, owner, status, score: safeScore })

  if (result.changes === 0) {
    return res.status(404).json({ message: 'Record not found' })
  }

  const updated = db
    .prepare('SELECT id, name, owner, status, score, created_at FROM projects WHERE id = ?')
    .get(id)

  return res.json(updated)
})

app.delete('/api/projects/:id', (req, res) => {
  const id = Number(req.params.id)

  if (!Number.isInteger(id)) {
    return res.status(400).json({ message: 'Invalid id' })
  }

  const result = db.prepare('DELETE FROM projects WHERE id = ?').run(id)
  if (result.changes === 0) {
    return res.status(404).json({ message: 'Record not found' })
  }

  return res.status(204).send()
})

app.post('/api/sql-lab/run', (req, res) => {
  const { sql } = req.body

  try {
    const result = runSqlStatement(sql)
    return res.json(result)
  } catch (error) {
    const status = Number(error.status) || 400
    return res.status(status).json({ message: error.message || 'SQL execution failed' })
  }
})

app.post('/api/sql-lab/reset', (_req, res) => {
  resetSqlLab()
  return res.json({ message: 'SQL Lab reset with starter data' })
})

app.get('/api/sql-lab/snapshot', (_req, res) => {
  const snapshot = getSqlLabSnapshot()
  return res.json(snapshot)
})

app.get('/api/sql-lab/full-snapshot', (_req, res) => {
  const snapshot = getEntireDatabaseSnapshot()
  return res.json(snapshot)
})

app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`)
})