/**
 * The model behind every agent. Claude Haiku 5.5 by default: fast and cheap enough to run on every
 * risk signal. Uses ANTHROPIC_API_KEY when set, otherwise Vercel AI Gateway.
 */
import { generateText, Output } from "ai";
import { createAnthropic } from "@ai-sdk/anthropic";
import type { z } from "zod";

export interface LlmUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface LlmResult<T> {
  output: T;
  usage: LlmUsage;
  ms: number;
  model: string;
}

export type Ask = <T>(a: { agent: string; system: string; prompt: string; schema: z.ZodType<T> }) => Promise<LlmResult<T>>;

// USD per million tokens (prompts under 100k tokens), from Anthropic's published Haiku 5.5 pricing.
export const PRICE = { input: 0.1, output: 0.5 };

export function modelLabel() {
  return process.env.KUMBUKA_MODEL ?? "claude-haiku-5-5";
}

function resolveModel() {
  const id = modelLabel();
  if (process.env.ANTHROPIC_API_KEY) return createAnthropic()(id);
  // AI Gateway ids look like "anthropic/<model>"
  return process.env.KUMBUKA_GATEWAY_MODEL ?? `anthropic/${id}`;
}

export const askClaude: Ask = async ({ system, prompt, schema }) => {
  const started = Date.now();
  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await generateText({
        model: resolveModel(),
        system,
        prompt,
        output: Output.object({ schema }),
        maxRetries: 2,
      });
      return {
        output: r.output as never,
        usage: { inputTokens: r.usage.inputTokens ?? 0, outputTokens: r.usage.outputTokens ?? 0 },
        ms: Date.now() - started,
        model: modelLabel(),
      };
    } catch (e) {
      lastErr = e;
      await new Promise((res) => setTimeout(res, 1500 * (attempt + 1)));
    }
  }
  throw lastErr;
};

export function costUsd(u: LlmUsage) {
  return (u.inputTokens * PRICE.input + u.outputTokens * PRICE.output) / 1_000_000;
}

/** Rough token estimate for prompts we only want to size (4 chars ≈ 1 token is close enough for English). */
export const approxTokens = (s: string) => Math.ceil(s.length / 4);
