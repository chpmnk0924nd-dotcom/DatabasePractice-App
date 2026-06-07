# Database Manipulation Portfolio Demo

Full-stack CRUD app that demonstrates database manipulation with a web interface.

- Frontend: React + Vite in `client`
- Backend: Node.js + Express in `server`
- Database: SQLite in `server/database.db`

## 1) Prerequisites

- Node.js 20+ installed
- npm installed (comes with Node.js)
- Windows PowerShell terminal (commands below are PowerShell-friendly)

Check your versions:

```bash
node -v
npm -v
```

## 2) Project structure

```text
DatabaseMin/
  client/   # React UI
  server/   # Express API + SQLite DB
```

## 3) First-time setup

From the project root:

```bash
npm install
```

This installs the root helper scripts used to run both services together.

## 4) Run locally (recommended)

From the project root:

```bash
npm start
```

This starts both apps:

- Frontend UI: http://localhost:5173
- Backend API: http://localhost:4000

Stop both services with `Ctrl + C` in the terminal.

## 5) How to use the app

Open http://localhost:5173 and test CRUD operations:

1. Create
   - Fill in `Project Name` and `Owner`
   - Select a `Status`
   - Adjust `Quality Score`
   - Click `Create Record`
2. Read
   - New and seeded records appear in `Projects Table`
3. Search
   - Type a project name or owner in `Search name or owner`
   - Click `Search`
4. Update
   - Click `Edit` on any row
   - Change values in the form
   - Click `Save Changes`
5. Delete
   - Click `Delete` on a row

## 6) API endpoints (for testing tools like Postman)

- Health check: `GET /health`
- List/search: `GET /api/projects?query=<text>`
- Create: `POST /api/projects`
- Update: `PUT /api/projects/:id`
- Delete: `DELETE /api/projects/:id`
- Run SQL in lab sandbox: `POST /api/sql-lab/run`
- Reset SQL lab tables: `POST /api/sql-lab/reset`

Base URL locally: http://localhost:4000

Example create payload:

```json
{
  "name": "New Analytics Module",
  "owner": "Nicho",
  "status": "active",
  "score": 85
}
```

## 7) Practice real SQL in the app

The dashboard includes a **SQL Practice Lab (SQLite)** section where you can execute SQL statements against a sandbox database.

Sandbox tables:

- `lab_customers`
- `lab_orders`

`lab_customers` columns are: `id`, `name`, `city`, `tier`.
`lab_orders` columns are: `id`, `customer_id`, `total`, `created_at`.

Try these examples in the SQL editor:

```sql
PRAGMA table_info(lab_customers);
```

```sql
SELECT * FROM lab_customers;
```

```sql
INSERT INTO lab_customers (name, city, tier)
VALUES ('Lena', 'Phoenix', 'gold');
```

```sql
UPDATE lab_orders
SET total = total + 10
WHERE customer_id = 1;
```

```sql
SELECT c.name, COUNT(o.id) AS orders, ROUND(COALESCE(SUM(o.total), 0), 2) AS revenue
FROM lab_customers c
LEFT JOIN lab_orders o ON o.customer_id = c.id
GROUP BY c.name
ORDER BY revenue DESC;
```

Use the **Reset Lab Data** button anytime to restore starter tables and records.

## 8) Run frontend and backend separately (optional)

Backend only:

```bash
cd server
copy .env.example .env
npm install
npm run dev
```

Frontend only:

```bash
cd client
copy .env.example .env
npm install
npm run dev
```

## 9) Troubleshooting

### `Missing script: start`

Run this command from the project root (`DatabaseMin`), not inside random folders:

```bash
npm start
```

### Port already in use

- Stop old terminals running Node/Vite
- Or change backend port in `server/.env`:

```text
PORT=4000
```

### Frontend loads but table shows API errors

- Make sure backend is running on http://localhost:4000
- Check `VITE_API_URL` in `client/.env` if you changed ports

## 10) Deployment notes

When you are ready to deploy later, use:

```bash
npm run deploy-all
```

This deploy helper publishes the frontend to GitHub Pages (when git remote is configured) and then prints backend deployment guidance.