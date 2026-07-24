# Database migration: SQLite → PostgreSQL (pgAdmin)

This app now uses **PostgreSQL** instead of SQLite (`ecommerce.db`), so it can
be managed through **pgAdmin**.

## What changed
- `config/db.js` — new `pg` connection pool (replaces `new sqlite3.Database(...)`)
- `config/schema.sql` — SQL to create the `users`, `products`, `orders`, and `order_items`
  tables, plus the same seed data the app used to insert automatically
- `server.js` — all `?` placeholders converted to Postgres's `$1, $2, ...` style;
  `this.lastID` (sqlite) replaced with `RETURNING id`; a few queries that read
  camelCase columns (`userId`, `createdAt`, etc.) now map them back to camelCase
  in the JSON response, since Postgres folds unquoted identifiers to lowercase
- `package.json` — removed `sqlite3`, added `pg`
- The old `ecommerce.db` SQLite file is no longer used and can be deleted

The frontend (`public/`) is unchanged — no changes were needed there.

## Setup steps

1. **Install PostgreSQL** if you haven't already, and open **pgAdmin**.
2. In pgAdmin, right-click **Servers → Register → Server** (skip if you already have one).
3. Right-click **Databases → Create → Database**, name it `ecommerce` (or whatever you set in `.env`).
4. Right-click the new `ecommerce` database → **Query Tool**, paste in the contents of
   `config/schema.sql`, and run it (F5). This creates the tables and seed data
   (admin login: `admin@shop.com` / `admin123`, user login: `user@shop.com` / `user123`).
5. Copy `.env.example` to `.env` and fill in your actual PostgreSQL credentials.
6. Install dependencies and run the server:
   ```bash
   npm install
   npm start
   ```
   You should see `PostgreSQL Connected` in the console.

## Notes
- The app will also auto-seed the admin/user accounts and sample products on first run
  if the tables are empty, same as before — running `schema.sql`'s seed section by hand
  is optional (it's written to be safe to run either way).
