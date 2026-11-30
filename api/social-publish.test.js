// The scheduled social posts (Owner console 2026-11-30, sched1130, L-22): the hourly site cron that publishes the posts whose time came -
// synthetic env, fake fetch.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import handler, { runSocialPublish } from './social-publish.js';

const res = () => { const r = { code: 0, body: null }; r.status = (c) => { r.code = c; return r; }; r.json = (b) => { r.body = b; return r; }; return r; };

describe('api/social-publish', () => {
  it('calls agents-room with the publish_due action and the shared cron secret only', async () => {
    const calls = [];
    const out = await runSocialPublish({ env: { VITE_SUPABASE_URL: 'https://synthetic.supabase.co/', CRON_SECRET: 'synthetic-cron-secret' },
      fetchImpl: async (url, init) => { calls.push({ url, init }); return { ok: true, status: 200, json: async () => ({ ok: true, due: 1, published: 1 }) }; } });
    expect(out).toMatchObject({ ok: true, outcome: 'completed' });
    expect(calls[0].url).toBe('https://synthetic.supabase.co/functions/v1/agents-room');
    expect(calls[0].init.headers).toEqual({ 'Content-Type': 'application/json', 'x-cron-secret': 'synthetic-cron-secret' });
    expect(JSON.parse(calls[0].init.body)).toEqual({ action: 'publish_due' });
  });
  it('refuses without the Vercel cron authorization; a missing configuration or a failed call fails', async () => {
    process.env.CRON_SECRET = 'synthetic-cron-secret';
    const r = res();
    await handler({ headers: { authorization: 'Bearer wrong' } }, r);
    expect(r.code).toBe(401);
    delete process.env.CRON_SECRET;
    expect((await runSocialPublish({ env: {}, fetchImpl: async () => { throw new Error('no call'); } })).ok).toBe(false);
    const env = { VITE_SUPABASE_URL: 'https://synthetic.supabase.co', CRON_SECRET: 's' };
    expect((await runSocialPublish({ env, fetchImpl: async () => ({ ok: false, status: 500, json: async () => null }) })).outcome).toBe('failed');
    expect((await runSocialPublish({ env, fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ ok: false }) }) })).outcome).toBe('failed');
  });
  it('runs every hour on the hour (the posts go out at 16:00 and 19:00 Israel time)', () => {
    const crons = JSON.parse(readFileSync('vercel.json', 'utf8')).crons;
    expect(crons).toContainEqual({ path: '/api/social-publish', schedule: '0 * * * *' });
  });
});
