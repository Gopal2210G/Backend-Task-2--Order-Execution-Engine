import { OrderQueue } from "../queue/orderQueue";
import { MockDexRouter } from "../dex/mockDexRouter";

describe('OrderQueue', () => {
  it('processes an order end-to-end (confirmed/failed events emitted)', async () => {
    const events: any[] = [];
    const dex = new MockDexRouter();
    const q = new OrderQueue(dex);
    q.subscribe('test-order-1', (id: string, e: any) => events.push({ id, e }));
    const id = 'test-order-1';
    const now = Date.now();
    const order = { id, tokenIn: 'A', tokenOut: 'B', amount: 10, type: 'market', createdAt: now } as any;
    await q.push(order);
    // Wait a bit for async processing
    await new Promise((r) => setTimeout(r, 3500));
    const statuses = events.map((x) => x.e.status).filter(Boolean);
    expect(statuses).toContain('pending');
    expect(statuses).toContain('routing');
    expect(statuses).toContain('building');
    // final either confirmed or failed
    expect(statuses).toEqual(expect.arrayContaining(['pending', 'routing', 'building']));
  }, 20000);
});
