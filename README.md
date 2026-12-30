# Budget ledger (Node.js + Supabase)

Needs Node.js 22 or newer.

## Run
    npm install
    npm test
    npm start          # http://localhost:3000

Without Supabase keys it runs in demo mode (one shared, in-memory ledger; use only on your own computer).

## Connect Supabase
1. Create a project at supabase.com.
2. Run `schema.sql` in the SQL Editor.
3. Copy `.env.example` to `.env` and add the project URL and anon (publishable) key. Never use the service_role key.
4. Restart, then create an account in the app.

## Rules used
- Remaining balance = income - expenditure.
- Savings rate = balance / income x 100 (not shown when income is zero).
- Money put into savings goals is not counted as expenditure.
- Changing currency changes the label only; amounts are not converted.
- Sessions expire (about an hour by default); sign in again.
- No bank connections or bank credentials.
