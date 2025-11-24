import PQueue from "p-queue";
import { sleep } from "../utils/sleep";
import EventEmitter from "events";

export type Order = {
  id: string;
  tokenIn: string;
  tokenOut: string;
  amount: number;
  type: "market" | "limit" | "sniper";
  slippage?: number;
  createdAt: number;
};

export type DexRouter = {
  getRaydiumQuote(tokenIn: string, tokenOut: string, amount: number): Promise<{ price: number; fee: number }>;
  getMeteoraQuote(tokenIn: string, tokenOut: string, amount: number): Promise<{ price: number; fee: number }>;
  executeSwap(dex: string, order: any): Promise<{ txHash: string; executedPrice: number }>;
};

type StatusCallback = (orderId: string, event: any) => void;

export class OrderQueue {
  private queue: PQueue;
  private dex: DexRouter;
  private emitter: EventEmitter;

  constructor(dex: DexRouter, concurrency = 10, rateLimitPerMin = 100) {
    this.queue = new PQueue({ concurrency, intervalCap: rateLimitPerMin, interval: 60_000 });
    this.dex = dex;
    this.emitter = new EventEmitter();
  }

  // subscribe to events for a specific orderId
  // subscribe returns the listener so caller can unsubscribe later
  subscribe(orderId: string, cb: StatusCallback) {
    const listener = (event: any) => cb(orderId, event);
    this.emitter.on(orderId, listener);
    return listener;
  }

  unsubscribe(orderId: string, listener: (event: any) => void) {
    this.emitter.off(orderId, listener);
  }

  async push(order: Order) {
    const id = order.id;
    this.emit(id, { status: "pending" });
    await this.queue.add(() => this.process(order));
    return id;
  }

  private emit(orderId: string, payload: any) {
    this.emitter.emit(orderId, payload);
  }

  private async process(order: Order) {
    const id = order.id;
    this.emit(id, { status: "routing" });
    // get quotes
    const [r, m] = await Promise.all([
      this.dex.getRaydiumQuote(order.tokenIn, order.tokenOut, order.amount),
      this.dex.getMeteoraQuote(order.tokenIn, order.tokenOut, order.amount),
    ]);
    const chosen = r.price < m.price ? { dex: "Raydium", quote: r } : { dex: "Meteora", quote: m };
    // log routing decision
    // eslint-disable-next-line no-console
    console.log(`Order ${id} routing decision: chosen=${chosen.dex} raydium=${r.price.toFixed(4)} meteora=${m.price.toFixed(4)}`);
    this.emit(id, { status: "building", routing: { raydium: r, meteora: m, chosen } });

    // build and submit with retries
    this.emit(id, { status: "submitted", dex: chosen.dex });
    let attempts = 0;
    const maxAttempts = 3;
    while (attempts < maxAttempts) {
      try {
        attempts++;
        const res = await this.dex.executeSwap(chosen.dex, order);
        // Enforce slippage protection if client provided a slippage value
        if (order.slippage !== undefined && order.slippage !== null) {
          const referencePrice = chosen.quote.price;
          const diff = Math.abs(res.executedPrice - referencePrice);
          const diffPct = diff / referencePrice;
          if (diffPct > order.slippage) {
            const err = `slippage exceeded: allowed=${order.slippage} actual=${diffPct.toFixed(6)}`;
            this.emit(id, { status: "failed", error: err });
            return { error: err };
          }
        }
        this.emit(id, { status: "confirmed", txHash: res.txHash, executedPrice: res.executedPrice });
        return res;
      } catch (err: any) {
        const wait = Math.pow(2, attempts) * 500;
        if (attempts >= maxAttempts) {
          this.emit(id, { status: "failed", error: String(err) });
          return { error: String(err) };
        }
        await sleep(wait);
      }
    }
  }
}
