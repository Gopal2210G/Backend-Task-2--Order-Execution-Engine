// scripts/e2e.js
// Usage: node scripts/e2e.js
// Posts a new order, connects to WS, subscribes and prints events until final state.
const WebSocket = require('ws');

(async () => {
  try {
    const body = { tokenIn: 'A', tokenOut: 'B', amount: 1 };
    const res = await fetch('http://localhost:3000/api/orders/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      console.error('POST failed', res.status, await res.text());
      process.exit(1);
    }
    const data = await res.json();
    const orderId = data.orderId;
    console.log('submitted orderId', orderId);

    const ws = new WebSocket('ws://localhost:3000/ws/orders');
    ws.on('open', () => {
      console.log('ws connected, subscribing');
      ws.send(JSON.stringify({ orderId }));
    });
    ws.on('message', (msg) => {
      try { const j = JSON.parse(msg.toString()); console.log(JSON.stringify(j, null, 2));
        if (j.status === 'confirmed' || j.status === 'failed') {
          console.log('final state reached, exiting');
          ws.close();
          process.exit(0);
        }
      } catch (e) { console.log('msg', msg.toString()); }
    });
    ws.on('error', (e) => { console.error('ws error', e && e.message); process.exit(1); });
    ws.on('close', () => { console.log('ws closed'); });
  } catch (err) {
    console.error('e2e error', err);
    process.exit(1);
  }
})();
