-- Run this in pgAdmin's Query Tool against your "ecommerce" database
-- (Right-click the database > Query Tool, paste this, and execute.)

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name TEXT,
  email TEXT UNIQUE,
  password TEXT,
  role TEXT
);

CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  name TEXT,
  description TEXT,
  price REAL,
  stock INTEGER,
  image TEXT
);

CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY,
  userId INTEGER,
  userName TEXT,
  total REAL,
  status TEXT,
  createdAt TEXT
);

CREATE TABLE IF NOT EXISTS order_items (
  id SERIAL PRIMARY KEY,
  orderId INTEGER,
  productId INTEGER,
  name TEXT,
  price REAL,
  quantity INTEGER
);

-- Seed data (matches what the app auto-seeds on first run if these
-- tables are empty; running this manually is optional).
INSERT INTO users (name, email, password, role)
SELECT 'Admin', 'admin@shop.com', 'admin123', 'admin'
WHERE NOT EXISTS (SELECT 1 FROM users);

INSERT INTO users (name, email, password, role)
SELECT 'User', 'user@shop.com', 'user123', 'user'
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'user@shop.com');

INSERT INTO products (name, description, price, stock, image)
SELECT * FROM (VALUES
  ('Blue Jacket', 'Comfortable jacket for daily wear.', 49.99, 12, 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=600&q=80'),
  ('Wireless Headphones', 'Noise-cancelling headphones for clear sound.', 79.99, 8, 'https://images.unsplash.com/photo-1518444020934-50b8f1c8b54f?auto=format&fit=crop&w=600&q=80'),
  ('Sneakers', 'Stylish sneakers with great support.', 59.99, 15, 'https://images.unsplash.com/photo-1528701800489-20c9f9a15f3b?auto=format&fit=crop&w=600&q=80')
) AS v(name, description, price, stock, image)
WHERE NOT EXISTS (SELECT 1 FROM products);
