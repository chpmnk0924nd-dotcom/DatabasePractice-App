import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'

const MAX_HISTORY = 20

const sourceFiles = [
  {
    id: 'client',
    name: 'client',
    type: 'folder',
    description: 'React frontend application with the dashboard UI and SQL practice experience.',
    children: [
      {
        id: 'client/src',
        name: 'src',
        type: 'folder',
        description: 'Frontend source files for layout, styling, and React bootstrapping.',
        children: [
          {
            id: 'client/src/App.jsx',
            name: 'App.jsx',
            type: 'file',
            description: 'Main React component for CRUD, SQL Lab, snapshots, and the project tree.',
          },
          {
            id: 'client/src/index.css',
            name: 'index.css',
            type: 'file',
            description: 'Global styles, responsive layout, tree styling, and dashboard presentation.',
          },
          {
            id: 'client/src/main.jsx',
            name: 'main.jsx',
            type: 'file',
            description: 'React entry point that mounts the app into the page.',
          },
        ],
      },
      {
        id: 'client/package.json',
        name: 'package.json',
        type: 'file',
        description: 'Frontend package scripts and dependencies for Vite, React, and deployment.',
      },
      {
        id: 'client/.env.example',
        name: '.env.example',
        type: 'file',
        description: 'Example frontend environment variable file for the API URL.',
      },
    ],
  },
  {
    id: 'server',
    name: 'server',
    type: 'folder',
    description: 'Express API, SQLite databases, and SQL Lab backend logic.',
    children: [
      {
        id: 'server/src',
        name: 'src',
        type: 'folder',
        description: 'Backend source files for CRUD routes, SQL Lab routes, and database setup.',
        children: [
          {
            id: 'server/src/db.js',
            name: 'db.js',
            type: 'file',
            description: 'Creates and seeds the main projects SQLite database used by the CRUD demo.',
          },
          {
            id: 'server/src/index.js',
            name: 'index.js',
            type: 'file',
            description: 'Express server entry point exposing CRUD, SQL Lab, and snapshot endpoints.',
          },
          {
            id: 'server/src/sqlLab.js',
            name: 'sqlLab.js',
            type: 'file',
            description: 'SQL Lab sandbox database helpers, query execution, and snapshot generation.',
          },
        ],
      },
      {
        id: 'server/database.db',
        name: 'database.db',
        type: 'file',
        description: 'Main SQLite database file storing the project records.',
      },
      {
        id: 'server/sql_lab.db',
        name: 'sql_lab.db',
        type: 'file',
        description: 'Separate SQLite sandbox used for practicing SQL safely.',
      },
      {
        id: 'server/package.json',
        name: 'package.json',
        type: 'file',
        description: 'Backend package scripts and dependencies for Express and SQLite.',
      },
    ],
  },
  {
    id: 'scripts',
    name: 'scripts',
    type: 'folder',
    description: 'Repository-level utility scripts used to streamline deployment tasks.',
    children: [
      {
        id: 'scripts/deploy-all.cjs',
        name: 'deploy-all.cjs',
        type: 'file',
        description: 'Root helper that checks git setup and runs the frontend deployment flow.',
      },
    ],
  },
  {
    id: 'README.md',
    name: 'README.md',
    type: 'file',
    description: 'Project documentation with setup, usage, SQL practice, and deployment instructions.',
  },
  {
    id: 'package.json',
    name: 'package.json',
    type: 'file',
    description: 'Root package file that starts both client and server together and provides deploy helpers.',
  },
]

const defaultExpandedNodes = ['client', 'client/src', 'server', 'server/src', 'scripts']

function findTreeNode(nodes, targetId) {
  for (const node of nodes) {
    if (node.id === targetId) {
      return node
    }

    if (node.children) {
      const foundChild = findTreeNode(node.children, targetId)
      if (foundChild) {
        return foundChild
      }
    }
  }

  return null
}

function buildDatabaseTree(fullSnapshot) {
  if (!fullSnapshot?.tables) {
    return []
  }

  return [
    {
      id: 'sql-lab-db',
      name: 'sql_lab.db',
      type: 'folder',
      description: 'Live SQL Lab database containing all practice tables and rows.',
      children: fullSnapshot.tables.map((table) => ({
        id: `table:${table.table}`,
        name: `${table.table} (${table.rowCount} rows)`,
        type: 'folder',
        description: `Table ${table.table} with columns: ${table.columns.join(', ') || 'none'}.`,
        children:
          table.rows.length > 0
            ? table.rows.map((row, rowIndex) => ({
                id: `table:${table.table}:row:${rowIndex}`,
                name: `row ${rowIndex + 1}`,
                type: 'file',
                description: table.columns
                  .map((column) => `${column}: ${String(row[column] ?? '')}`)
                  .join(' | '),
              }))
            : [
                {
                  id: `table:${table.table}:empty`,
                  name: 'no rows',
                  type: 'file',
                  description: `${table.table} currently has no rows.`,
                },
              ],
      })),
    },
  ]
}

function getSelectedDatabaseTarget(selectedTreeId) {
  if (!selectedTreeId.startsWith('table:')) {
    return null
  }

  const parts = selectedTreeId.split(':')
  if (parts.length < 2) {
    return null
  }

  const table = parts[1]
  const rowIndex = parts[2] === 'row' ? Number(parts[3]) : null

  return {
    table,
    rowIndex: Number.isInteger(rowIndex) ? rowIndex : null,
  }
}

const starterQueries = [
  {
    label: 'Inspect customer table schema',
    sql: 'PRAGMA table_info(lab_customers);',
  },
  {
    label: 'Select all customers',
    sql: 'SELECT * FROM lab_customers ORDER BY id;',
  },
  {
    label: 'Join customers and orders',
    sql: `SELECT c.name, c.city, o.total
FROM lab_customers c
JOIN lab_orders o ON o.customer_id = c.id
ORDER BY o.total DESC;`,
  },
  {
    label: 'Insert a new customer (includes tier)',
    sql: `INSERT INTO lab_customers (name, city, tier)
VALUES ('Lena', 'Phoenix', 'gold');`,
  },
  {
    label: 'Revenue by customer',
    sql: `SELECT c.name, COUNT(o.id) AS orders, ROUND(COALESCE(SUM(o.total), 0), 2) AS revenue
FROM lab_customers c
LEFT JOIN lab_orders o ON o.customer_id = c.id
GROUP BY c.name
ORDER BY revenue DESC;`,
  },
]

function App() {
  const api = useMemo(
    () => axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://localhost:4000' }),
    [],
  )

  const [projects, setProjects] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [sqlLoading, setSqlLoading] = useState(false)
  const [sqlError, setSqlError] = useState('')
  const [sqlResult, setSqlResult] = useState(null)
  const [sqlSnapshotLoading, setSqlSnapshotLoading] = useState(false)
  const [sqlSnapshotError, setSqlSnapshotError] = useState('')
  const [sqlSnapshot, setSqlSnapshot] = useState(null)
  const [fullSnapshotLoading, setFullSnapshotLoading] = useState(false)
  const [fullSnapshotError, setFullSnapshotError] = useState('')
  const [fullSnapshot, setFullSnapshot] = useState(null)
  const [expandedNodes, setExpandedNodes] = useState(() => new Set(defaultExpandedNodes))
  const [selectedTreeId, setSelectedTreeId] = useState('sql-lab-db')
  const [queryHistory, setQueryHistory] = useState([])
  const [autoRefresh, setAutoRefresh] = useState(false)
  const [toasts, setToasts] = useState([])
  const sqlLabRef = useRef(null)
  const fullSnapshotRef = useRef(null)
  const autoRefreshRef = useRef(null)
  const [sql, setSql] = useState(
    'SELECT c.name, c.city, o.total\nFROM lab_customers c\nJOIN lab_orders o ON o.customer_id = c.id\nORDER BY o.total DESC;',
  )
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState({
    name: '',
    owner: '',
    status: 'planned',
    score: 50,
  })

  const loadProjects = async () => {
    setLoading(true)
    setError('')
    try {
      const response = await api.get('/api/projects', {
        params: search ? { query: search } : {},
      })
      setProjects(response.data)
    } catch {
      setError('Could not load data. Check if your API server is running.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadProjects()
    loadSqlSnapshot()
    loadFullSnapshot()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const loadSqlSnapshot = async () => {
    setSqlSnapshotLoading(true)
    setSqlSnapshotError('')
    try {
      const response = await api.get('/api/sql-lab/snapshot')
      setSqlSnapshot(response.data)
    } catch {
      setSqlSnapshotError('Could not load SQL Lab snapshot.')
      setSqlSnapshot(null)
    } finally {
      setSqlSnapshotLoading(false)
    }
  }

  const loadFullSnapshot = async () => {
    setFullSnapshotLoading(true)
    setFullSnapshotError('')
    try {
      const response = await api.get('/api/sql-lab/full-snapshot')
      setFullSnapshot(response.data)
    } catch {
      setFullSnapshotError('Could not load full database snapshot.')
      setFullSnapshot(null)
    } finally {
      setFullSnapshotLoading(false)
    }
  }

  const resetForm = () => {
    setEditingId(null)
    setForm({
      name: '',
      owner: '',
      status: 'planned',
      score: 50,
    })
  }

  const onChange = (event) => {
    const { name, value } = event.target
    setForm((previous) => ({
      ...previous,
      [name]: name === 'score' ? Number(value) : value,
    }))
  }

  const submitForm = async (event) => {
    event.preventDefault()
    setError('')
    try {
      if (editingId) {
        await api.put(`/api/projects/${editingId}`, form)
      } else {
        await api.post('/api/projects', form)
      }
      resetForm()
      await loadProjects()
    } catch {
      setError('Save failed. Please review your inputs and try again.')
    }
  }

  const startEdit = (project) => {
    setEditingId(project.id)
    setForm({
      name: project.name,
      owner: project.owner,
      status: project.status,
      score: project.score,
    })
  }

  const removeProject = async (id) => {
    setError('')
    try {
      await api.delete(`/api/projects/${id}`)
      if (editingId === id) {
        resetForm()
      }
      await loadProjects()
    } catch {
      setError('Delete failed. Please try again.')
    }
  }

  const pushToast = useCallback((message, type = 'success') => {
    const id = Date.now()
    setToasts((previous) => [...previous, { id, message, type }])
    setTimeout(() => setToasts((previous) => previous.filter((t) => t.id !== id)), 3500)
  }, [])

  const pushHistory = useCallback((sqlText) => {
    setQueryHistory((previous) => {
      const without = previous.filter((q) => q !== sqlText)
      return [sqlText, ...without].slice(0, MAX_HISTORY)
    })
  }, [])

  const runSql = async () => {
    setSqlLoading(true)
    setSqlError('')
    try {
      const response = await api.post('/api/sql-lab/run', { sql })
      setSqlResult(response.data)
      pushHistory(sql)
      if (response.data.resultType === 'mutation') {
        pushToast(`${response.data.statementType} — ${response.data.changes} row(s) changed`)
      } else if (response.data.resultType === 'message') {
        pushToast(response.data.message)
      }
      await loadSqlSnapshot()
      await loadFullSnapshot()
    } catch (requestError) {
      const message = requestError.response?.data?.message || 'SQL failed to execute.'
      setSqlError(message)
      setSqlResult(null)
    } finally {
      setSqlLoading(false)
    }
  }

  const resetSqlLab = async () => {
    setSqlLoading(true)
    setSqlError('')
    try {
      const response = await api.post('/api/sql-lab/reset')
      setSqlResult({ resultType: 'message', message: response.data.message })
      pushToast('Lab data reset to defaults')
      await loadSqlSnapshot()
      await loadFullSnapshot()
    } catch {
      setSqlError('Reset failed. Ensure the API server is running.')
    } finally {
      setSqlLoading(false)
    }
  }

  // Auto-refresh polling
  useEffect(() => {
    if (autoRefresh) {
      autoRefreshRef.current = setInterval(() => {
        loadSqlSnapshot()
        loadFullSnapshot()
      }, 5000)
    } else {
      clearInterval(autoRefreshRef.current)
    }
    return () => clearInterval(autoRefreshRef.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRefresh])

  // Ctrl+Enter to run SQL
  const handleSqlKeyDown = (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault()
      runSql()
    }
  }

  // Auto-scroll to highlighted section when tree selection changes
  useEffect(() => {
    if (selectedTreeId === 'sql-lab-db') {
      fullSnapshotRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } else if (selectedTreeId.startsWith('table:')) {
      const parts = selectedTreeId.split(':')
      if (parts.length === 2) {
        fullSnapshotRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      } else {
        sqlLabRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    }
  }, [selectedTreeId])

  const databaseTree = useMemo(() => buildDatabaseTree(fullSnapshot), [fullSnapshot])
  const selectedTreeNode =
    findTreeNode(databaseTree, selectedTreeId) || findTreeNode(sourceFiles, selectedTreeId)
  const selectedDatabaseTarget = getSelectedDatabaseTarget(selectedTreeId)
  const selectedEntireDatabase = selectedTreeId === 'sql-lab-db'

  useEffect(() => {
    if (!databaseTree.length) {
      return
    }

    setExpandedNodes((previous) => {
      const next = new Set(previous)
      next.add('sql-lab-db')
      for (const tableNode of databaseTree[0].children || []) {
        next.add(tableNode.id)
      }
      return next
    })

    if (!selectedTreeNode) {
      setSelectedTreeId('sql-lab-db')
    }
  }, [databaseTree, selectedTreeNode])

  const toggleFolder = (nodeId) => {
    setExpandedNodes((previous) => {
      const next = new Set(previous)
      if (next.has(nodeId)) {
        next.delete(nodeId)
      } else {
        next.add(nodeId)
      }
      return next
    })
  }

  const renderTree = (nodes) => (
    <ul className="tree-list">
      {nodes.map((node) => (
        <li key={node.id} className={`tree-node ${node.type}`}>
          {node.type === 'folder' ? (
            <>
              <button
                type="button"
                className={`tree-trigger ${selectedTreeId === node.id ? 'active' : ''}`}
                onClick={() => {
                  toggleFolder(node.id)
                  setSelectedTreeId(node.id)
                }}
                aria-expanded={expandedNodes.has(node.id)}
              >
                <span className="tree-caret">{expandedNodes.has(node.id) ? '▾' : '▸'}</span>
                <span className="tree-label">{node.name}</span>
              </button>
              {expandedNodes.has(node.id) && node.children ? renderTree(node.children) : null}
            </>
          ) : (
            <button
              type="button"
              className={`tree-trigger file ${selectedTreeId === node.id ? 'active' : ''}`}
              onClick={() => setSelectedTreeId(node.id)}
            >
              <span className="tree-caret">•</span>
              <span className="tree-label">{node.name}</span>
            </button>
          )}
        </li>
      ))}
    </ul>
  )

  return (
    <main className="app-layout">
      <div className="content-column">
        <header className="hero">
          <div className="hero-brand">
            <div className="brand-logo">
              <span className="brand-icon">⬡</span>
              <span className="brand-name">NickDB<sup>™</sup></span>
            </div>
            <p className="brand-byline">Created by <strong>Nicholas Deno</strong></p>
          </div>
          <p className="eyebrow">Portfolio Demo</p>
          <h1>Database Manipulation Dashboard</h1>
          <p>
            Full-stack CRUD app with React, Express, and SQLite. Build, query, update, and remove
            records in real time.
          </p>
        </header>

        <section className="panel how-it-works">
          <h2>How it works</h2>
          <ol>
            <li>Use the form to create, update, and delete project records.</li>
            <li>Search records in the Projects Table by project name or owner.</li>
            <li>Practice SQL in the SQL Lab with real SELECT, INSERT, UPDATE, and DELETE queries.</li>
            <li>Run queries to view results, and reset lab data anytime with one click.</li>
          </ol>
        </section>

        <section className="panel features-panel">
          <h2>Features &amp; How to Use Them</h2>
          <ul className="features-list">
            <li>
              <span className="feature-name">Ctrl+Enter to run SQL</span>
              <span className="feature-desc">Click inside the SQL editor and press <kbd>Ctrl+Enter</kbd> (or <kbd>⌘+Enter</kbd> on Mac) to run your query without clicking the button.</span>
            </li>
            <li>
              <span className="feature-name">Query history</span>
              <span className="feature-desc">Every query you run is saved in a <strong>Recent Queries</strong> list below the editor. Click any entry to reload it instantly.</span>
            </li>
            <li>
              <span className="feature-name">Copy starter queries</span>
              <span className="feature-desc">Each example query card has a <kbd>⎘</kbd> copy button in the top-right corner. Click it to copy the SQL directly to your clipboard.</span>
            </li>
            <li>
              <span className="feature-name">Auto-scroll to highlights</span>
              <span className="feature-desc">Click any item in the <strong>Folder and File Tree</strong> on the right and the page automatically scrolls to the matching database section.</span>
            </li>
            <li>
              <span className="feature-name">Toast notifications</span>
              <span className="feature-desc">After INSERT, UPDATE, DELETE, or Reset operations a confirmation toast appears in the bottom-right corner showing what changed.</span>
            </li>
            <li>
              <span className="feature-name">Clear results</span>
              <span className="feature-desc">After running a query a <strong>Clear Results</strong> button appears next to the auto-refresh toggle. Click it to dismiss output without re-running.</span>
            </li>
            <li>
              <span className="feature-name">Auto-refresh toggle</span>
              <span className="feature-desc">Check <strong>Auto-refresh every 5s</strong> below the editor to keep the Live Data Snapshot and Entire Database Snapshot panels up to date automatically.</span>
            </li>
            <li>
              <span className="feature-name">Tree highlighting</span>
              <span className="feature-desc">Click the root <strong>sql_lab.db</strong> folder to highlight the whole database panel. Click a table to highlight that section. Click a row to highlight that row.</span>
            </li>
          </ul>
        </section>

        <section className="panel">
          <h2>{editingId ? 'Update Project' : 'Add Project'}</h2>
          <form className="form-grid" onSubmit={submitForm}>
            <label>
              Project Name
              <input name="name" value={form.name} onChange={onChange} required maxLength={80} />
            </label>

            <label>
              Owner
              <input name="owner" value={form.owner} onChange={onChange} required maxLength={80} />
            </label>

            <label>
              Status
              <select name="status" value={form.status} onChange={onChange}>
                <option value="planned">Planned</option>
                <option value="active">Active</option>
                <option value="completed">Completed</option>
              </select>
            </label>

            <label>
              Quality Score: {form.score}
              <input
                type="range"
                name="score"
                min="0"
                max="100"
                value={form.score}
                onChange={onChange}
              />
            </label>

            <div className="button-row">
              <button type="submit">{editingId ? 'Save Changes' : 'Create Record'}</button>
              {editingId && (
                <button type="button" className="ghost" onClick={resetForm}>
                  Cancel Edit
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="panel">
          <div className="toolbar">
            <h2>Projects Table</h2>
            <div className="search-row">
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name or owner"
              />
              <button type="button" onClick={loadProjects}>
                Search
              </button>
            </div>
          </div>

          {error && <p className="message error">{error}</p>}
          {loading ? (
            <p className="message">Loading records...</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Name</th>
                    <th>Owner</th>
                    <th>Status</th>
                    <th>Score</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {projects.length === 0 && (
                    <tr>
                      <td colSpan="6" className="empty">
                        No records found.
                      </td>
                    </tr>
                  )}
                  {projects.map((project) => (
                    <tr key={project.id}>
                      <td>{project.id}</td>
                      <td>{project.name}</td>
                      <td>{project.owner}</td>
                      <td>
                        <span className={`badge ${project.status}`}>{project.status}</span>
                      </td>
                      <td>{project.score}</td>
                      <td className="actions">
                        <button type="button" className="ghost" onClick={() => startEdit(project)}>
                          Edit
                        </button>
                        <button
                          type="button"
                          className="danger"
                          onClick={() => removeProject(project.id)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="panel" ref={sqlLabRef}>
        <div className="toolbar">
          <h2>SQL Practice Lab (SQLite)</h2>
          <div className="button-row sql-actions">
            <button type="button" className="ghost" onClick={resetSqlLab}>
              Reset Lab Data
            </button>
            <button type="button" onClick={runSql}>
              Run SQL
            </button>
          </div>
        </div>

        <p className="sql-help">
          Practice real SQL against isolated tables: <strong>lab_customers</strong> and
          <strong> lab_orders</strong>. Press <kbd>Ctrl+Enter</kbd> to run.
        </p>
        <p className="sql-schema-hint">
          SQL Lab schema: <strong>lab_customers</strong>(id, name, city, tier) and
          <strong> lab_orders</strong>(id, customer_id, total, created_at).
        </p>

        <div className="starter-list" aria-label="Starter SQL queries">
          {starterQueries.map((query) => (
            <div key={query.label} className="starter-item-wrap">
              <button
                type="button"
                className="starter-item"
                onClick={() => setSql(query.sql)}
              >
                <span>{query.label}</span>
                <pre>{query.sql}</pre>
              </button>
              <button
                type="button"
                className="copy-btn"
                title="Copy query"
                onClick={() => {
                  navigator.clipboard.writeText(query.sql)
                  pushToast('Query copied to clipboard')
                }}
              >
                ⎘
              </button>
            </div>
          ))}
        </div>

        <textarea
          className="sql-input"
          value={sql}
          onChange={(event) => setSql(event.target.value)}
          onKeyDown={handleSqlKeyDown}
          placeholder="Write one SQL statement here... (Ctrl+Enter to run)"
          spellCheck="false"
        />

        <div className="sql-controls">
          <label className="auto-refresh-toggle">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
            />
            Auto-refresh every 5s
          </label>
          {sqlResult && (
            <button
              type="button"
              className="ghost"
              onClick={() => { setSqlResult(null); setSqlError('') }}
            >
              Clear Results
            </button>
          )}
        </div>

        {queryHistory.length > 0 && (
          <div className="query-history">
            <p className="query-history-title">Recent Queries</p>
            <ul>
              {queryHistory.map((q, i) => (
                <li key={i}>
                  <button
                    type="button"
                    className="history-item"
                    onClick={() => setSql(q)}
                    title={q}
                  >
                    {q.length > 60 ? q.slice(0, 60) + '…' : q}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {sqlLoading && <p className="message">Running SQL...</p>}
        {sqlError && <p className="message error">{sqlError}</p>}

        {sqlResult && (
          <div className="sql-result">
            {sqlResult.resultType === 'rows' && (
              <>
                <p className="message">Rows returned: {sqlResult.rowCount}</p>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        {sqlResult.columns.map((column) => (
                          <th key={column}>{column}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {sqlResult.rows.length === 0 && (
                        <tr>
                          <td colSpan={Math.max(sqlResult.columns.length, 1)} className="empty">
                            Query returned no rows.
                          </td>
                        </tr>
                      )}
                      {sqlResult.rows.map((row, index) => (
                        <tr key={index}>
                          {sqlResult.columns.map((column) => (
                            <td key={`${index}-${column}`}>{String(row[column] ?? '')}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {sqlResult.resultType === 'mutation' && (
              <p className="message">
                Statement executed. Changes: {sqlResult.changes}. Last insert id:{' '}
                {sqlResult.lastInsertRowid || 'n/a'}
              </p>
            )}

            {sqlResult.resultType === 'message' && (
              <p className="message">{sqlResult.message}</p>
            )}
          </div>
        )}

        <div className="sql-result sql-snapshot">
          <h3>Live Data Snapshot</h3>
          <p className="message">Current table contents after your latest query.</p>

          {sqlSnapshotLoading && <p className="message">Refreshing snapshot...</p>}
          {sqlSnapshotError && <p className="message error">{sqlSnapshotError}</p>}

          {!sqlSnapshotLoading &&
            !sqlSnapshotError &&
            sqlSnapshot?.tables?.map((table) => (
              <div
                key={table.table}
                className={`snapshot-table ${selectedDatabaseTarget?.table === table.table ? 'highlighted-section' : ''}`}
              >
                <h4 className={selectedDatabaseTarget?.table === table.table ? 'highlighted-table' : ''}>
                  {table.table}
                </h4>

                {!table.available && <p className="message error">{table.message}</p>}

                {table.available && (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          {table.columns.map((column) => (
                            <th key={column}>{column}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {table.rows.length === 0 && (
                          <tr>
                            <td colSpan={Math.max(table.columns.length, 1)} className="empty">
                              No rows in {table.table}.
                            </td>
                          </tr>
                        )}
                        {table.rows.map((row, rowIndex) => (
                          <tr
                            key={`${table.table}-${rowIndex}`}
                            className={
                              selectedDatabaseTarget?.table === table.table &&
                              selectedDatabaseTarget?.rowIndex === rowIndex
                                ? 'highlighted-row'
                                : ''
                            }
                          >
                            {table.columns.map((column) => (
                              <td key={`${table.table}-${rowIndex}-${column}`}>
                                {String(row[column] ?? '')}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))}
        </div>
        </section>

        <section className={`panel full-snapshot-panel ${selectedEntireDatabase ? 'highlighted-section' : ''}`} ref={fullSnapshotRef}>
          <div className="toolbar">
            <h2>Entire Database Snapshot</h2>
            <button type="button" className="ghost" onClick={loadFullSnapshot}>
              Refresh Snapshot
            </button>
          </div>

          <p className="message">All SQL Lab tables and their current rows.</p>

          {fullSnapshotLoading && <p className="message">Loading full snapshot...</p>}
          {fullSnapshotError && <p className="message error">{fullSnapshotError}</p>}

          {!fullSnapshotLoading && !fullSnapshotError && fullSnapshot && (
            <>
              <p className="message">Tables found: {fullSnapshot.tableCount}</p>
              {fullSnapshot.tables.map((table) => (
                <div
                  key={table.table}
                  className={`snapshot-table ${selectedDatabaseTarget?.table === table.table ? 'highlighted-section' : ''}`}
                >
                  <h4 className={selectedDatabaseTarget?.table === table.table ? 'highlighted-table' : ''}>
                    {table.table} ({table.rowCount} rows)
                  </h4>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          {table.columns.map((column) => (
                            <th key={column}>{column}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {table.rows.length === 0 && (
                          <tr>
                            <td colSpan={Math.max(table.columns.length, 1)} className="empty">
                              No rows in {table.table}.
                            </td>
                          </tr>
                        )}
                        {table.rows.map((row, rowIndex) => (
                          <tr
                            key={`${table.table}-full-${rowIndex}`}
                            className={
                              selectedDatabaseTarget?.table === table.table &&
                              selectedDatabaseTarget?.rowIndex === rowIndex
                                ? 'highlighted-row'
                                : ''
                            }
                          >
                            {table.columns.map((column) => (
                              <td key={`${table.table}-full-${rowIndex}-${column}`}>
                                {String(row[column] ?? '')}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </>
          )}
        </section>
      </div>

      <aside className="panel tree-panel">
        <div className="tree-header">
          <p className="eyebrow">Database View</p>
          <h2>Folder and File Tree</h2>
          <p>Live database contents displayed as an interactive tree.</p>
        </div>

        {databaseTree.length > 0 ? (
          renderTree(databaseTree)
        ) : (
          <p className="message">Load or refresh the database snapshot to populate the tree.</p>
        )}

        <div className="source-files-block">
          <p className="source-files-title">Database Source Files</p>
          {renderTree(sourceFiles)}
        </div>

        {selectedTreeNode && (
          <div className="tree-details">
            <p className="eyebrow">Selected Item</p>
            <h3>{selectedTreeNode.name}</h3>
            <p className="tree-path">{selectedTreeNode.id}</p>
            <p>{selectedTreeNode.description}</p>
          </div>
        )}
      </aside>

      {toasts.length > 0 && (
        <div className="toast-container" aria-live="polite">
          {toasts.map((toast) => (
            <div key={toast.id} className={`toast toast-${toast.type}`}>
              {toast.message}
            </div>
          ))}
        </div>
      )}
    </main>
  )
}

export default App
