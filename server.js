require('dotenv').config();
const express = require('express');
const { randomUUID } = require('crypto');
const { createClient } = require('@supabase/supabase-js');
const { CURRENCIES } = require('./public/calc');
const { SUPABASE_URL: url, SUPABASE_ANON_KEY: key, PORT = 3000 } = process.env;
const demo = !url || !key;
const client = token => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false },
  global: token ? { headers: { Authorization: `Bearer ${token}` } } : {} });
const fail = (msg, status = 400) => { throw Object.assign(new Error(msg), { status }); };
const ok = ({ data, error }) => error ? fail(error.message) : data;
const text = v => String(v ?? '').trim().slice(0, 80);

function cleanTx(t = {}) {
  const amount = Math.round(Number(t.amount) * 100) / 100;
  if (!(amount > 0 && amount < 1e12)) fail('Enter an amount greater than zero.');
  const d = new Date(t.date + 'T00:00:00Z');
  if (!/^\d{4}-\d\d-\d\d$/.test(t.date) || isNaN(d) || d.toISOString().slice(0, 10) !== t.date) fail('Enter a valid date.');
  if (!['income', 'expense', 'saving'].includes(t.kind) || !text(t.category)) fail('Choose a category.');
  return { date: t.date, kind: t.kind, category: text(t.category), description: text(t.description), amount };
}
function cleanSettings(s = {}) {
  const names = a => [...new Set((Array.isArray(a) ? a : []).map(text).filter(Boolean))].slice(0, 50);
  const budgets = {};
  for (const [k, v] of Object.entries(s.budgets || {})) if (Number(v) > 0 && Number(v) < 1e12) budgets[text(k)] = Number(v);
  const monthlyBudget = Number(s.monthlyBudget ?? s.monthlyIncome);
  return { currency: CURRENCIES.includes(s.currency) ? s.currency : 'NGN',
    custom: names(s.custom), goals: names(s.goals), budgets,
    monthlyBudget: Number.isFinite(monthlyBudget) && monthlyBudget > 0 && monthlyBudget < 1e12
      ? Math.round(monthlyBudget * 100) / 100 : 0 };
}

// Demo store: held in memory, lost on restart
const mem = { tx: [], settings: cleanSettings() };
const memory = {
  load: async () => ({ settings: mem.settings, transactions: mem.tx }),
  add: async t => { mem.tx.push({ id: randomUUID(), ...t }); },
  edit: async (id, t) => { mem.tx = mem.tx.map(x => x.id === id ? { id, ...t } : x); },
  remove: async id => { mem.tx = mem.tx.filter(x => x.id !== id); },
  save: async s => { mem.settings = s; },
  restore: async (s, list) => { mem.settings = s; mem.tx = list.map(t => ({ id: randomUUID(), ...t })); }
};
// Supabase store: row level security limits every query to the signed-in user
function supa(db, user_id) {
  const tx = () => db.from('transactions');
  const all = async cols => {
    const rows = [];
    for (let i = 0; ; i += 1000) {
      const page = ok(await tx().select(cols).order('id').range(i, i + 999));
      rows.push(...page); if (page.length < 1000) return rows;
    }
  };
  const save = async data => ok(await db.from('settings').upsert({ user_id, data }));
  return {
    save,
    load: async () => ({ settings: cleanSettings(ok(await db.from('settings').select('data').maybeSingle())?.data),
      transactions: await all('id,date,kind,category,description,amount') }),
    add: async t => ok(await tx().insert(t)),
    edit: async (id, t) => ok(await tx().update(t).eq('id', id)),
    remove: async id => ok(await tx().delete().eq('id', id)),
    restore: async (s, list) => { // insert first so a failure never wipes existing data
      const old = (await all('id')).map(r => r.id);
      if (list.length) ok(await tx().insert(list));
      for (let i = 0; i < old.length; i += 100) ok(await tx().delete().in('id', old.slice(i, i + 100)));
      await save(s);
    }
  };
}

const app = express();
app.use(express.json({ limit: '2mb' }), express.static(__dirname + '/public'));
app.get('/api/config', (req, res) => res.json({ demo }));
app.post('/api/auth', async (req, res) => {
  if (demo) fail('Supabase is not configured.');
  const { email, password, signup } = req.body || {};
  const auth = client().auth;
  const data = ok(await (signup ? auth.signUp({ email, password }) : auth.signInWithPassword({ email, password })));
  res.json({ token: data.session?.access_token || null });
});
app.use('/api', async (req, res, next) => {
  if (demo) { req.store = memory; return next(); }
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  const { data } = token ? await client().auth.getUser(token) : { data: {} };
  if (!data?.user) fail('Please sign in.', 401);
  req.store = supa(client(token), data.user.id);
  next();
});
const done = res => res.json({ ok: true });
app.get('/api/data', async (req, res) => res.json(await req.store.load()));
app.post('/api/transactions', async (req, res) => { await req.store.add(cleanTx(req.body)); done(res); });
app.put('/api/transactions/:id', async (req, res) => { await req.store.edit(req.params.id, cleanTx(req.body)); done(res); });
app.delete('/api/transactions/:id', async (req, res) => { await req.store.remove(req.params.id); done(res); });
app.put('/api/settings', async (req, res) => { await req.store.save(cleanSettings(req.body)); done(res); });
app.post('/api/restore', async (req, res) => {
  const b = req.body || {};
  if (!Array.isArray(b.transactions) || !b.settings) fail('This is not a valid backup.');
  await req.store.restore(cleanSettings(b.settings), b.transactions.map(cleanTx));
  done(res);
});
app.use((err, req, res, next) => res.status(err.status || 500).json({ error: err.message }));
app.listen(PORT, () => console.log(`http://localhost:${PORT}${demo ? '  (demo mode: data is not saved permanently)' : ''}`));
