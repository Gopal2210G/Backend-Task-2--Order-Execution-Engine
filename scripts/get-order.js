// scripts/get-order.js
const Database = require('better-sqlite3');
const id = process.argv[2];
if (!id) {
  console.error('Usage: node scripts/get-order.js <orderId>');
  process.exit(1);
}
const db = new Database(process.env.ORDERS_DB || 'orders.db', { readonly: true });
const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
if (!row) {
  console.log('Order not found');
  process.exit(0);
}
console.log(JSON.stringify(row, null, 2));
