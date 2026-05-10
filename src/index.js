const express = require('express');
const { pool, init } = require('./db');
const { client, connect } = require('./cache');

const app = express();
app.use(express.json());

// GET all products (with Redis cache)
app.get('/products', async (req, res) => {
  const cached = await client.get('products');
  if (cached) {
    return res.json({ source: 'cache', data: JSON.parse(cached) });
  }
  const result = await pool.query('SELECT * FROM products');
  await client.setEx('products', 30, JSON.stringify(result.rows));
  res.json({ source: 'database', data: result.rows });
});

// POST add a product
app.post('/products', async (req, res) => {
  const { name, price, stock } = req.body;
  const result = await pool.query(
    'INSERT INTO products (name, price, stock) VALUES ($1, $2, $3) RETURNING *',
    [name, price, stock]
  );
  await client.del('products');  // invalidate cache
  res.json(result.rows[0]);
});

// GET one product
app.get('/products/:id', async (req, res) => {
  const result = await pool.query(
    'SELECT * FROM products WHERE id = $1',
    [req.params.id]
  );
  if (!result.rows[0]) return res.status(404).json({ error: 'Not found' });
  res.json(result.rows[0]);
});

// DELETE a product
app.delete('/products/:id', async (req, res) => {
  await pool.query('DELETE FROM products WHERE id = $1', [req.params.id]);
  await client.del('products');  // invalidate cache
  res.json({ message: 'Deleted' });
});

// health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

const start = async () => {
  await connect();
  await init();
  app.listen(3000, () => console.log('API running on port 3000 ✅'));
};

start();