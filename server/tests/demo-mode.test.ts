import { afterEach, describe, expect, it, vi } from 'vitest';

const load = async (vars: Record<string, string>) => {
  vi.resetModules();
  for (const [name, value] of Object.entries(vars)) vi.stubEnv(name, value);
  return (await import('../src/config/env.js')).env;
};

describe('simulated payments in production', () => {
  const production = { NODE_ENV: 'production', PAYMENTS_MODE: 'simulated' };

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it.each(['', 'false', '1'])('are refused when DEMO_MODE is "%s"', async (value) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(process, 'exit').mockImplementation(() => {
      throw new Error('exit');
    });
    await expect(load({ ...production, DEMO_MODE: value })).rejects.toThrow();
  });

  it('are allowed only when DEMO_MODE is "true"', async () => {
    expect((await load({ ...production, DEMO_MODE: 'true' })).DEMO_MODE).toBe(true);
  });
});
