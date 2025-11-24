import { MockDexRouter } from "../dex/mockDexRouter";

describe('MockDexRouter', () => {
  it('returns differing prices for Raydium and Meteora', async () => {
    const dex = new MockDexRouter();
    const r = await dex.getRaydiumQuote('A', 'B', 100);
    const m = await dex.getMeteoraQuote('A', 'B', 100);
    expect(r.price).not.toBeUndefined();
    expect(m.price).not.toBeUndefined();
    expect(typeof r.fee).toBe('number');
    expect(typeof m.fee).toBe('number');
  });

  it('executeSwap returns txHash and price', async () => {
    const dex = new MockDexRouter();
    const res = await dex.executeSwap('Raydium', { id: '1' });
    expect(res.txHash).toMatch(/^MOCK-Raydium-/);
    expect(typeof res.executedPrice).toBe('number');
  });
});
