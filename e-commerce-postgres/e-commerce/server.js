const express = require('express');
const cors = require('cors');
const path = require('path');
const http = require('http');
const { Server } = require('socket.io');
const pool = require('./config/db');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

function dbRun(sql, params = []) {
  return pool.query(sql, params);
}

async function dbGet(sql, params = []) {
  const result = await pool.query(sql, params);
  return result.rows[0];
}

async function dbAll(sql, params = []) {
  const result = await pool.query(sql, params);
  return result.rows;
}

io.on('connection', (socket) => {
  console.log('Socket connected:', socket.id);
  socket.on('disconnect', () => {
    console.log('Socket disconnected:', socket.id);
  });
});

async function initDb() {
  await dbRun(`CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name TEXT,
    email TEXT UNIQUE,
    password TEXT,
    role TEXT
  )`);

  await dbRun(`CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    name TEXT,
    description TEXT,
    price REAL,
    stock INTEGER,
    image TEXT
  )`);

  await dbRun(`CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    userId INTEGER,
    userName TEXT,
    total REAL,
    status TEXT,
    createdAt TEXT
  )`);

  await dbRun(`CREATE TABLE IF NOT EXISTS order_items (
    id SERIAL PRIMARY KEY,
    orderId INTEGER,
    productId INTEGER,
    name TEXT,
    price REAL,
    quantity INTEGER
  )`);

  const userCount = await dbGet('SELECT COUNT(*) AS count FROM users');
  if (Number(userCount.count) === 0) {
    await dbRun('INSERT INTO users (name, email, password, role) VALUES ($1, $2, $3, $4)', [
      'Admin', 'admin@shop.com', 'admin123', 'admin'
    ]);
    await dbRun('INSERT INTO users (name, email, password, role) VALUES ($1, $2, $3, $4)', [
      'User', 'user@shop.com', 'user123', 'user'
    ]);
  }

  const productCount = await dbGet('SELECT COUNT(*) AS count FROM products');
  if (Number(productCount.count) === 0) {
    const products = [
      {
        name: 'Blue Jacket',
        description: 'Comfortable jacket for daily wear.',
        price: 49.99,
        stock: 12,
        image: 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Wireless Headphones',
        description: 'Noise-cancelling headphones for clear sound.',
        price: 79.99,
        stock: 8,
        image: 'https://images.unsplash.com/photo-1518444020934-50b8f1c8b54f?auto=format&fit=crop&w=600&q=80'
      },
      {
        name: 'Sneakers',
        description: 'Stylish sneakers with great support.',
        price: 59.99,
        stock: 15,
        image: 'https://images.unsplash.com/photo-1528701800489-20c9f9a15f3b?auto=format&fit=crop&w=600&q=80'
      }
    ];
    for (const product of products) {
      await dbRun(
        'INSERT INTO products (name, description, price, stock, image) VALUES ($1, $2, $3, $4, $5)',
        [product.name, product.description, product.price, product.stock, product.image]
      );
    }
  }
}

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await dbGet('SELECT id, name, email, role FROM users WHERE email = $1 AND password = $2', [email, password]);
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: 'Login failed' });
  }
});

app.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ message: 'All fields are required' });
  }
  try {
    const existing = await dbGet('SELECT id FROM users WHERE email = $1', [email]);
    if (existing) {
      return res.status(409).json({ message: 'Email already registered' });
    }
    const inserted = await dbGet(
      'INSERT INTO users (name, email, password, role) VALUES ($1, $2, $3, $4) RETURNING id',
      [name, email, password, 'user']
    );
    const user = await dbGet('SELECT id, name, email, role FROM users WHERE id = $1', [inserted.id]);
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: 'Registration failed' });
  }
});

app.get('/api/products', async (req, res) => {
  try {
    const products = await dbAll('SELECT * FROM products');
    res.json(products);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load products' });
  }
});

app.post('/api/products', async (req, res) => {
  const { name, description, price, stock, image, role } = req.body;
  if (role !== 'admin') {
    return res.status(403).json({ message: 'Admin only' });
  }
  try {
    const inserted = await dbGet(
      'INSERT INTO products (name, description, price, stock, image) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      [name, description, Number(price), Number(stock), image || 'https://via.placeholder.com/600x400?text=No+Image']
    );
    const product = await dbGet('SELECT * FROM products WHERE id = $1', [inserted.id]);
    res.json(product);
  } catch (error) {
    res.status(500).json({ message: 'Could not add product' });
  }
});

app.put('/api/products/:id', async (req, res) => {
  const { id } = req.params;
  const { name, description, price, stock, image, role } = req.body;
  if (role !== 'admin') {
    return res.status(403).json({ message: 'Admin only' });
  }
  try {
    const product = await dbGet('SELECT * FROM products WHERE id = $1', [Number(id)]);
    if (!product) {
      return res.status(404).json({ message: 'Not found' });
    }
    await dbRun(
      'UPDATE products SET name = $1, description = $2, price = $3, stock = $4, image = $5 WHERE id = $6',
      [name, description, Number(price), Number(stock), image || product.image, Number(id)]
    );
    const updated = await dbGet('SELECT * FROM products WHERE id = $1', [Number(id)]);
    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: 'Could not update product' });
  }
});

app.delete('/api/products/:id', async (req, res) => {
  const { id } = req.params;
  const { role } = req.body;
  if (role !== 'admin') {
    return res.status(403).json({ message: 'Admin only' });
  }
  try {
    await dbRun('DELETE FROM products WHERE id = $1', [Number(id)]);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ message: 'Could not delete product' });
  }
});

app.post('/api/orders', async (req, res) => {
  const { user, cart } = req.body;
  if (!user || !cart || cart.length === 0) {
    return res.status(400).json({ message: 'Cart is empty or user not authenticated' });
  }
  try {
    const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const insertedOrder = await dbGet(
      'INSERT INTO orders (userId, userName, total, status, createdAt) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      [user.id, user.name, Number(total.toFixed(2)), 'Processing', new Date().toISOString()]
    );
    const orderId = insertedOrder.id;
    for (const item of cart) {
      await dbRun(
        'INSERT INTO order_items (orderId, productId, name, price, quantity) VALUES ($1, $2, $3, $4, $5)',
        [orderId, item.id, item.name, item.price, item.quantity]
      );
      await dbRun('UPDATE products SET stock = stock - $1 WHERE id = $2', [item.quantity, item.id]);
    }
    const order = await dbGet('SELECT * FROM orders WHERE id = $1', [orderId]);
    const items = await dbAll('SELECT productId, name, price, quantity FROM order_items WHERE orderId = $1', [orderId]);
    const orderResponse = {
      id: order.id,
      userId: order.userid,
      userName: order.username,
      total: order.total,
      status: order.status,
      createdAt: order.createdat,
      items: items.map((i) => ({ productId: i.productid, name: i.name, price: i.price, quantity: i.quantity })),
    };
    io.emit('orderCreated', orderResponse);
    res.json(orderResponse);
  } catch (error) {
    res.status(500).json({ message: 'Could not create order' });
  }
});

app.get('/api/orders', async (req, res) => {
  const userId = Number(req.query.userId);
  if (!userId) {
    return res.json([]);
  }
  try {
    const rows = await dbAll(
      `SELECT o.id, o.userId, o.userName, o.total, o.status, o.createdAt,
              oi.productId, oi.name AS "productName", oi.price, oi.quantity
       FROM orders o
       JOIN order_items oi ON oi.orderId = o.id
       WHERE o.userId = $1
       ORDER BY o.id DESC`,
      [userId]
    );
    const grouped = rows.reduce((acc, row) => {
      if (!acc[row.id]) {
        acc[row.id] = {
          id: row.id,
          userId: row.userid,
          userName: row.username,
          total: row.total,
          status: row.status,
          createdAt: row.createdat,
          items: []
        };
      }
      acc[row.id].items.push({ productId: row.productid, name: row.productName, price: row.price, quantity: row.quantity });
      return acc;
    }, {});
    res.json(Object.values(grouped));
  } catch (error) {
    res.status(500).json({ message: 'Could not fetch orders' });
  }
});

app.put('/api/admin/orders/:id/status', async (req, res) => {
  const { id } = req.params;
  const { status, role } = req.body;
  if (role !== 'admin') {
    return res.status(403).json({ message: 'Admin only' });
  }
  try {
    const order = await dbGet('SELECT * FROM orders WHERE id = $1', [Number(id)]);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    await dbRun('UPDATE orders SET status = $1 WHERE id = $2', [status, Number(id)]);
    const items = await dbAll('SELECT productId, name, price, quantity FROM order_items WHERE orderId = $1', [Number(id)]);
    const updated = {
      id: order.id,
      userId: order.userid,
      userName: order.username,
      total: order.total,
      status,
      createdAt: order.createdat,
      items: items.map((i) => ({ productId: i.productid, name: i.name, price: i.price, quantity: i.quantity })),
    };
    io.emit('orderStatusUpdated', updated);
    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: 'Could not update order status' });
  }
});

app.get('/api/admin/orders', async (req, res) => {
  const role = req.query.role;
  if (role !== 'admin') {
    return res.status(403).json({ message: 'Admin only' });
  }
  try {
    const rows = await dbAll(
      `SELECT o.id, o.userId, o.userName, o.total, o.status, o.createdAt,
              oi.productId, oi.name AS "productName", oi.price, oi.quantity
       FROM orders o
       JOIN order_items oi ON oi.orderId = o.id
       ORDER BY o.id DESC`
    );
    const grouped = rows.reduce((acc, row) => {
      if (!acc[row.id]) {
        acc[row.id] = {
          id: row.id,
          userId: row.userid,
          userName: row.username,
          total: row.total,
          status: row.status,
          createdAt: row.createdat,
          items: []
        };
      }
      acc[row.id].items.push({ productId: row.productid, name: row.productName, price: row.price, quantity: row.quantity });
      return acc;
    }, {});
    res.json(Object.values(grouped));
  } catch (error) {
    res.status(500).json({ message: 'Could not fetch admin orders' });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

initDb()
  .then(() => {
    server.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to initialize database', err);
    process.exit(1);
  });
