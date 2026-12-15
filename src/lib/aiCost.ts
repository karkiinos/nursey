import type Anthropic from "@anthropic-ai/sdk";

/**
 * What one Claude call actually cost, worked out from the token counts Claude sends back.
 * Stored in millionths of a dollar ("micros") so the running monthly total stays a whole number.
 *
 * Prices are per million tokens (Claude API list prices, Dec 2026). Cache writes cost 1.25x input
 * (5-minute cache) or 2x (1-hour cache); cache reads cost 0.1x input. Haiku 5.5 charges 5x once a
 * prompt passes 100K tokens. An unknown model is billed at a higher-than-Opus rate so the cap errs on the safe side.
 * If Anthropic changes prices, update this table.
 */
type Rate = { input: number; output: number; longPromptOver?: number; longMultiplier?: number };
const RATES: (Rate & { match: RegExp })[] = [
  { match: /haiku-5-5/, input: 0.1, output: 0.5, longPromptOver: 100_000, longMultiplier: 5 },
  { match: /sonnet-5-5/, input: 2, output: 10 },
  { match: /opus-5-5/, input: 4, output: 20 },
];
const FALLBACK_RATE: Rate = { input: 5, output: 25 };

export function costMicros(model: string, usage: Anthropic.Beta.BetaUsage | null | undefined): number {
  if (!usage) return 0;
  const rate: Rate = RATES.find((r) => r.match.test(model)) ?? FALLBACK_RATE;
  const input = usage.input_tokens ?? 0;
  const output = usage.output_tokens ?? 0;
  const cacheRead = usage.cache_read_input_tokens ?? 0;
  const cacheWriteTotal = usage.cache_creation_input_tokens ?? 0;
  const cacheWrite1h = usage.cache_creation?.ephemeral_1h_input_tokens ?? 0;
  const cacheWrite5m = Math.max(0, cacheWriteTotal - cacheWrite1h);

  const prompt = input + cacheRead + cacheWriteTotal;
  const long = rate.longPromptOver && prompt > rate.longPromptOver ? (rate.longMultiplier ?? 1) : 1;
  const inRate = rate.input * long;
  const outRate = rate.output * long;

  // $ per million tokens x tokens = micro-dollars.
  const micros =
    input * inRate + cacheWrite5m * inRate * 1.25 + cacheWrite1h * inRate * 2 + cacheRead * inRate * 0.1 + output * outRate;
  return Math.ceil(micros);
}
