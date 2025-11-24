import { sleep } from "../utils/sleep";
import { v4 as uuidv4 } from "uuid";

const basePrice = 100; // mock base price for token pair

export type Quote = { price: number; fee: number };

export class MockDexRouter {
  async getRaydiumQuote(tokenIn: string, tokenOut: string, amount: number): Promise<Quote> {
    await sleep(200 + Math.random() * 100);
    return { price: basePrice * (0.98 + Math.random() * 0.04), fee: 0.003 };
  }

  async getMeteoraQuote(tokenIn: string, tokenOut: string, amount: number): Promise<Quote> {
    await sleep(200 + Math.random() * 100);
    return { price: basePrice * (0.97 + Math.random() * 0.05), fee: 0.002 };
  }

  async executeSwap(dex: string, order: any) {
    // Simulate execution latency
    await sleep(2000 + Math.random() * 1000);
    const txHash = `MOCK-${dex}-${uuidv4()}`;
    const executedPrice = basePrice * (0.98 + Math.random() * 0.04);
    return { txHash, executedPrice };
  }
}
