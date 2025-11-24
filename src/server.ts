import Fastify from "fastify";
import websocketPlugin from "@fastify/websocket";
import { v4 as uuidv4 } from "uuid";
import { OrderQueue, Order } from "./queue/orderQueue";
import { MockDexRouter } from "./dex/mockDexRouter";
import { insertOrder, updateOrder, getOrder } from "./db/sqlite";

const server = Fastify({ logger: true });


const dex = new MockDexRouter();
const orderQueue = new OrderQueue(dex);

// We'll persist status updates by subscribing per-order when orders are created


// POST /api/orders/execute => returns orderId. For live updates, connect to /ws/orders and send initial order payload.
server.post('/api/orders/execute', async (req, reply) => {
  const body = req.body as any;
  if (!body || !body.tokenIn || !body.tokenOut || !body.amount) {
    return reply.status(400).send({ error: 'tokenIn, tokenOut, amount required' });
  }
  const id = uuidv4();
  const order: Order = { id, tokenIn: body.tokenIn, tokenOut: body.tokenOut, amount: Number(body.amount), type: body.type || 'market', slippage: body.slippage, createdAt: Date.now() };
  insertOrder(order);
  // push to queue (status events will be sent to subscribers)
  const listener = orderQueue.subscribe(id, (_orderId, event) => {
    if (event.status) {
      const fields: any = { status: event.status };
      if (event.error) fields.lastError = event.error;
      if (event.txHash) fields.txHash = event.txHash;
      if (event.executedPrice) fields.executedPrice = event.executedPrice;
      updateOrder(id, fields);
    }
  });
  orderQueue.push(order).catch((e) => server.log.error(e));
  return { orderId: id };
});

// WebSocket endpoint: client connects and sends initial JSON { orderId } to subscribe to updates for that order,
// or send full order payload to submit & subscribe in the same connection.
server.get('/ws/orders', { websocket: true }, (connection /* SocketStream */, req /* FastifyRequest */) => {
  const socket = connection.socket;
  const onMessage = async (message: any) => {
    try {
      const data = JSON.parse(message.toString());
      if (data.orderId) {
        // subscribe existing order - stream current status once and forward updates
        const existing = getOrder(data.orderId);
        socket.send(JSON.stringify({ orderId: data.orderId, status: 'subscribed', current: existing }));
        const listener = orderQueue.subscribe(data.orderId, (orderId: string, event: any) => {
          socket.send(JSON.stringify({ orderId, ...event }));
        });
        socket.on('close', () => {
          try { orderQueue.unsubscribe(data.orderId, listener); } catch (e) {}
        });
      } else if (data.tokenIn && data.tokenOut && data.amount) {
        // create & submit order, stream updates on same ws
        const id = uuidv4();
        const order: Order = { id, tokenIn: data.tokenIn, tokenOut: data.tokenOut, amount: Number(data.amount), type: data.type || 'market', slippage: data.slippage, createdAt: Date.now() };
        insertOrder(order);
        // set temporary status callback for this socket
        const listener = orderQueue.subscribe(id, (orderId: string, event: any) => {
          socket.send(JSON.stringify({ orderId, ...event }));
          if (event.status === 'confirmed' || event.status === 'failed') {
            try { orderQueue.unsubscribe(id, listener); } catch (e) {}
          }
        });
        orderQueue.push(order).catch((e) => socket.send(JSON.stringify({ orderId: id, status: 'failed', error: String(e) })));
        socket.send(JSON.stringify({ orderId: id, status: 'submitted' }));
        socket.on('close', () => { try { orderQueue.unsubscribe(id, listener); } catch (e) {} });
      } else {
        socket.send(JSON.stringify({ error: 'invalid message' }));
      }
    } catch (err) {
      socket.send(JSON.stringify({ error: 'invalid json' }));
    }
  };
  socket.on('message', onMessage);
});

export const start = async () => {
  try {
    await server.register(websocketPlugin);
    await server.listen({ port: 3000, host: '0.0.0.0' });
  } catch (err) {
    server.log.error(err);
    // eslint-disable-next-line no-process-exit
    process.exit(1);
  }
};

// Only start server if this file is run directly (not imported by tests)
if (require.main === module) {
  start();
}

export default server;
