// scripts/ws-client.js
const WebSocket = require('ws');
const orderId = process.argv[2];
if (!orderId) {
  console.error('Usage: node scripts/ws-client.js <orderId>');
  process.exit(1);
}
const ws = new WebSocket('ws://localhost:3000/ws/orders');
ws.on('open', () => {
  console.log('connected, subscribing to', orderId);
  ws.send(JSON.stringify({ orderId }));
});
ws.on('message', (msg) => {
  try { console.log(JSON.stringify(JSON.parse(msg.toString()), null, 2)); }
  catch { console.log('raw:', msg.toString()); }
});
ws.on('error', (e) => console.error('ws error', e.message || e));
ws.on('close', (code, reason) => console.log('ws closed', code, reason && reason.toString()));
