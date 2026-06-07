const Database = require('better-sqlite3')

const sqlLabDb = new Database('sql_lab.db')

function seedSqlLab() {
  sqlLabDb.exec(`
    DROP TABLE IF EXISTS lab_orders;
    DROP TABLE IF EXISTS lab_customers;

    CREATE TABLE lab_customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      tier TEXT NOT NULL CHECK(tier IN ('silver', 'gold', 'platinum'))
    );

    CREATE TABLE lab_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL,
      total REAL NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(customer_id) REFERENCES lab_customers(id)
    );
  `)

  const insertCustomer = sqlLabDb.prepare(
    'INSERT INTO lab_customers (name, city, tier) VALUES (@name, @city, @tier)',
  )
  const insertOrder = sqlLabDb.prepare(
    'INSERT INTO lab_orders (customer_id, total) VALUES (@customer_id, @total)',
  )

  const insertMany = sqlLabDb.transaction(() => {
    insertCustomer.run({ name: 'Nicho', city: 'Seattle', tier: 'platinum' })
    insertCustomer.run({ name: 'Avery', city: 'Austin', tier: 'gold' })
    insertCustomer.run({ name: 'Mika', city: 'Denver', tier: 'silver' })

    insertOrder.run({ customer_id: 1, total: 120.5 })
    insertOrder.run({ customer_id: 1, total: 89.99 })
    insertOrder.run({ customer_id: 2, total: 42.0 })
  })

  insertMany()
}

function initializeSqlLab() {
  const tableExists = sqlLabDb
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='lab_customers'")
    .get()

  if (!tableExists) {
    seedSqlLab()
  }
}

function normalizeSql(sql) {
  return String(sql || '').trim()
}

function getStatementType(sql) {
  const match = sql.match(/^([a-zA-Z]+)/)
  return match ? match[1].toUpperCase() : ''
}

function runSqlStatement(sql) {
  const normalizedSql = normalizeSql(sql)
  if (!normalizedSql) {
    const error = new Error('SQL statement is required')
    error.status = 400
    throw error
  }

  const statementType = getStatementType(normalizedSql)

  if (['SELECT', 'WITH', 'PRAGMA', 'EXPLAIN'].includes(statementType)) {
    const statement = sqlLabDb.prepare(normalizedSql)
    const rows = statement.all()
    const columns = statement.columns().map((column) => column.name)
    return {
      resultType: 'rows',
      statementType,
      rowCount: rows.length,
      columns,
      rows,
    }
  }

  if (['INSERT', 'UPDATE', 'DELETE', 'REPLACE'].includes(statementType)) {
    const result = sqlLabDb.prepare(normalizedSql).run()
    return {
      resultType: 'mutation',
      statementType,
      changes: result.changes,
      lastInsertRowid: Number(result.lastInsertRowid || 0),
    }
  }

  sqlLabDb.exec(normalizedSql)
  return {
    resultType: 'message',
    statementType,
    message: 'Statement executed successfully',
  }
}

function tableExists(tableName) {
  const row = sqlLabDb
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name = ?")
    .get(tableName)
  return Boolean(row)
}

function getTableSnapshot(tableName, orderBy) {
  if (!tableExists(tableName)) {
    return {
      table: tableName,
      available: false,
      message: `${tableName} does not exist. Create it and run snapshot again.`,
      columns: [],
      rows: [],
    }
  }

  const statement = sqlLabDb.prepare(`SELECT * FROM ${tableName} ORDER BY ${orderBy}`)
  const rows = statement.all()
  const columns = statement.columns().map((column) => column.name)

  return {
    table: tableName,
    available: true,
    columns,
    rows,
  }
}

function getSqlLabSnapshot() {
  return {
    tables: [
      getTableSnapshot('lab_customers', 'id ASC'),
      getTableSnapshot('lab_orders', 'id ASC'),
    ],
  }
}

function quoteIdentifier(name) {
  return `"${String(name).replace(/"/g, '""')}"`
}

function getEntireDatabaseSnapshot() {
  const tables = sqlLabDb
    .prepare(
      `SELECT name
       FROM sqlite_master
       WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
       ORDER BY name ASC`,
    )
    .all()

  const resultTables = tables.map((table) => {
    const tableName = table.name
    const quotedTableName = quoteIdentifier(tableName)

    const columnInfo = sqlLabDb.prepare(`PRAGMA table_info(${quotedTableName})`).all()
    const columns = columnInfo.map((column) => column.name)

    const rows = sqlLabDb.prepare(`SELECT * FROM ${quotedTableName}`).all()

    return {
      table: tableName,
      columns,
      rowCount: rows.length,
      rows,
    }
  })

  return {
    tableCount: resultTables.length,
    tables: resultTables,
  }
}

module.exports = {
  initializeSqlLab,
  resetSqlLab: seedSqlLab,
  runSqlStatement,
  getSqlLabSnapshot,
  getEntireDatabaseSnapshot,
}