import express from 'express';

const app = express();
app.use(express.json());
const limit = process.env.ITEM_LIMIT;

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.get('/api/items', async (_req, res) => {
  try {
    const rows = await loadItems(Number(limit) || 50);
    res.json(rows);
  } catch { /* ignore */ }
});

async function loadItems(max: number) {
  return db.prepare('SELECT * FROM items WHERE active=? LIMIT ?').all(1, max);
}
