import Database from "better-sqlite3";
import { Order } from "../queue/orderQueue";

// Use in-memory DB for tests or allow overriding via ORDERS_DB env var
const dbFile = process.env.ORDERS_DB || (process.env.NODE_ENV === 'test' ? ':memory:' : 'orders.db');
const db = new Database(dbFile);

db.exec(`
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  tokenIn TEXT,
  tokenOut TEXT,
  amount REAL,
  type TEXT,
  slippage REAL,
  createdAt INTEGER,
  status TEXT,
  lastError TEXT,
  txHash TEXT,
  executedPrice REAL
);
`);

export const insertOrder = (order: Order) => {
  const stmt = db.prepare(`INSERT INTO orders (id, tokenIn, tokenOut, amount, type, slippage, createdAt, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  stmt.run(order.id, order.tokenIn, order.tokenOut, order.amount, order.type, order.slippage || null, order.createdAt, "pending");
};

export const updateOrder = (id: string, fields: Partial<Record<string, any>>) => {
  const sets = Object.keys(fields).map((k) => `${k} = @${k}`).join(", ");
  if (!sets) return;
  const stmt = db.prepare(`UPDATE orders SET ${sets} WHERE id = @id`);
  stmt.run({ id, ...fields });
};

export const getOrder = (id: string) => db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id);
