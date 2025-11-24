import { OrderQueue } from "../queue/orderQueue";

// Deterministic mock dex to test slippage handling
const makeDex = (quotePrice: number, executedPrice: number) => ({
  getRaydiumQuote: async (_a: string, _b: string, _c: number) => ({ price: quotePrice, fee: 0 }),
  getMeteoraQuote: async (_a: string, _b: string, _c: number) => ({ price: quotePrice + 1, fee: 0 }),
  executeSwap: async (_dex: string, _order: any) => ({ txHash: 'MOCK-TX', executedPrice }),
});

describe('Slippage protection', () => {
  it('emits failed when executedPrice exceeds allowed slippage', async () => {
    const events: any[] = [];
    const dex = makeDex(100, 112); // executed price 12% worse
    const q = new OrderQueue(dex as any);
    q.subscribe('o1', (id: string, e: any) => events.push({ id, e }));
    const order = { id: 'o1', tokenIn: 'A', tokenOut: 'B', amount: 1, type: 'market', slippage: 0.05, createdAt: Date.now() } as any;
    await q.push(order);
    // wait for processing
    await new Promise((r) => setTimeout(r, 100));
    const statuses = events.map((x) => x.e.status).filter(Boolean);
    expect(statuses).toContain('failed');
  });

  it('emits confirmed when executedPrice within slippage', async () => {
    const events: any[] = [];
    const dex = makeDex(100, 102); // executed price 2% worse
    const q = new OrderQueue(dex as any);
    q.subscribe('o2', (id: string, e: any) => events.push({ id, e }));
    const order = { id: 'o2', tokenIn: 'A', tokenOut: 'B', amount: 1, type: 'market', slippage: 0.05, createdAt: Date.now() } as any;
    await q.push(order);
    // wait for processing
    await new Promise((r) => setTimeout(r, 100));
    const statuses = events.map((x) => x.e.status).filter(Boolean);
    expect(statuses).toContain('confirmed');
  });
});
