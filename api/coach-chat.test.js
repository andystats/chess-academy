import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import handler from './coach-chat.js';

function mockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    end() {
      return this;
    },
  };
}

describe('api/coach-chat Vercel AI Coach serverless function', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    delete process.env.KV_REST_API_URL;
    delete process.env.KV_REST_API_TOKEN;
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.OPENAI_API_KEY;
    delete process.env.GEMINI_API_KEY;
  });

  it('returns 501 with Vercel Environment Variables guidance when no LLM key is configured', async () => {
    const res = mockRes();
    await handler(
      {
        method: 'POST',
        body: { question: 'What should I look for here?', structuredBrief: 'FEN: start' },
      },
      res,
    );
    expect(res.statusCode).toBe(501);
    expect(res.body.error).toMatch(/Vercel Project Settings/i);
  });

  it('proxies coaching questions to Anthropic Claude when ANTHROPIC_API_KEY is set', async () => {
    process.env.ANTHROPIC_API_KEY = 'sk-ant-test-key';
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        content: [{ type: 'text', text: 'Look to control d4 and castle kingside.' }],
      }),
    }));

    const res = mockRes();
    await handler(
      {
        method: 'POST',
        body: { question: 'What is my plan?', structuredBrief: 'FEN: start' },
      },
      res,
    );

    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({
      provider: 'anthropic',
      model: 'claude-sonnet-5-5',
      text: 'Look to control d4 and castle kingside.',
    });
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  });

  it('automatically upgrades retired claude-sonnet-4-5 requests to claude-sonnet-5-5 without sending a 404 call', async () => {
    process.env.ANTHROPIC_API_KEY = 'sk-ant-test-key';
    globalThis.fetch = vi.fn(async (_url, init) => {
      const sent = JSON.parse(init.body);
      expect(sent.model).toBe('claude-sonnet-5-5');
      expect(sent.thinking).toBeUndefined();
      return {
        ok: true,
        status: 200,
        json: async () => ({
          content: [{ type: 'text', text: 'Upgraded cleanly.' }],
        }),
      };
    });

    const res = mockRes();
    await handler(
      {
        method: 'POST',
        body: {
          question: 'Test legacy cached model',
          structuredBrief: 'FEN: start',
          model: 'claude-sonnet-4-5',
        },
      },
      res,
    );

    expect(res.statusCode).toBe(200);
    expect(res.body.model).toBe('claude-sonnet-5-5');
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  });
});
