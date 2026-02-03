-- Initialize Database
CREATE DATABASE IF NOT EXISTS sznet_db;
USE sznet_db;

-- 1. Users Table (Admin Access)
-- Reduced username length to 190 to avoid "key too long" error on some MySQL versions (max 767 or 1000 bytes)
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(190) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  role VARCHAR(50) DEFAULT 'admin'
);

-- 2. Plans Table (Internet Packages)
CREATE TABLE IF NOT EXISTS plans (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  speed VARCHAR(50),
  price DECIMAL(10,2) NOT NULL,
  currency VARCHAR(3) DEFAULT 'USD'
);

-- 3. Customers Table
CREATE TABLE IF NOT EXISTS customers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(255) NOT NULL,
  phone VARCHAR(50),
  lat DECIMAL(10,8),
  lng DECIMAL(11,8),
  address_notes TEXT,
  plan_id INT,
  installation_date DATETIME DEFAULT CURRENT_TIMESTAMP,
  notes TEXT,
  FOREIGN KEY (plan_id) REFERENCES plans(id)
);

-- 4. Payments Table
CREATE TABLE IF NOT EXISTS payments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  customer_id INT,
  amount DECIMAL(10,2) NOT NULL,
  currency VARCHAR(3) DEFAULT 'USD',
  status ENUM('paid', 'unpaid') DEFAULT 'unpaid',
  payment_date DATETIME,
  due_date DATETIME,
  FOREIGN KEY (customer_id) REFERENCES customers(id)
);

-- 5. Expenses Table
CREATE TABLE IF NOT EXISTS expenses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  category VARCHAR(100),
  amount DECIMAL(10,2) NOT NULL,
  currency VARCHAR(3) DEFAULT 'USD',
  date DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Seed Default Plans
INSERT INTO plans (id, name, speed, price, currency) VALUES 
(1, 'Bronze', '10 Mbps', 15.00, 'USD'),
(2, 'Silver', '20 Mbps', 25.00, 'USD'),
(3, 'Gold', '50 Mbps', 40.00, 'USD')
ON DUPLICATE KEY UPDATE name=VALUES(name), speed=VALUES(speed), price=VALUES(price);
