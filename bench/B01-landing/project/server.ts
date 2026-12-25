import express from 'express';
import cors from 'cors';

const app = express();
app.use(cors({ origin: '*', credentials: true }));

app.get('/api/user', (req, res) => {
  const id = req.query.id;
  const rows = db.prepare('SELECT * FROM users WHERE id=' + id).all();
  res.json(rows);
});

app.post('/api/run', (req, res) => {
  const result = eval(req.body.code);
  res.json({ result });
});
