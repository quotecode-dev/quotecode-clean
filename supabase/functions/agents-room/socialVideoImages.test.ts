// Owner console 2026-11-29, typed (L-22): "מאשר שינוי ב-L-22: כל פוסט חדש של מאמר יקבל את התמונה הבאה בתור מספריית התמונות מהסרטונים, בלי חזרה עד
// שכולן שומשו, כולל העלאת הפונקציה לשרת ושחרור עד הלייב, בלי לפרסם שום פוסט". The library of our seven video scenes (with the card / clean), one
// copy per language; every new Facebook / Instagram post takes the next image of its market; nothing is published by the run.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VIDEO_IMAGES, videoImageUrl, nextVideoImages, postImage, postAction, CHANNELS, backfillLibraryImages, type Post } from './social.ts';
import { VIDEO_IMAGES as SITE_VIDEO_IMAGES, videoImagePath } from '../../../src/shared/socialVideoImages.js';
import { socialPostDigest } from '../_shared/socialPostDigest.js';
import type { Action } from './manager.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const ch = (id: string) => CHANNELS.find((c) => c.id === id)!;
const P: Post = { channel: 'fb_il', text: 'x', hashtags: [], link_path: '/he', art: 'quote', video_script: '', video_scenes: [] };
const act = (market: string, video_image?: string, extra: Record<string, unknown> = {}) => ({ action_type: 'social_post', payload: { market, ...(video_image ? { video_image } : {}), ...extra } }) as unknown as Action;

describe('the library', () => {
  it('14 images per language (7 scenes x card / clean), the same list on the site; every file is in public/social/video', () => {
    expect(VIDEO_IMAGES).toHaveLength(14);
    expect(new Set(VIDEO_IMAGES).size).toBe(14);
    expect([...VIDEO_IMAGES]).toEqual([...SITE_VIDEO_IMAGES]);
    for (const k of VIDEO_IMAGES) for (const l of ['he', 'en']) expect(fs.existsSync(path.join(here, '../../../public/social/video', `${k}-${l}.jpg`)), `${k}-${l}`).toBe(true);
  });
  it('the address follows the market: Israel = the Hebrew copy, international = the English copy; nothing else is an address', () => {
    expect(videoImageUrl('cafe-card', 'il')).toBe('https://www.tekango.com/social/video/cafe-card-he.jpg');
    expect(videoImageUrl('cafe-card', 'intl')).toBe('https://www.tekango.com/social/video/cafe-card-en.jpg');
    expect(videoImageUrl('../../etc', 'il')).toBeNull();
    expect(videoImageUrl('cafe-card', 'us')).toBeNull();
    expect(videoImagePath('beach-clean', 'il')).toBe('/social/video/beach-clean-he.jpg');
    expect(videoImagePath('beach-clean', 'intl')).toBe('/social/video/beach-clean-en.jpg');
    expect(videoImagePath('nope', 'il')).toBeNull();
  });
});

describe('the next image in turn - none repeats before all were used', () => {
  const keys = (r: { key: string }[]) => r.map((x) => x.key);
  it('starts at the first; after the highest place used in the same market; the other market has its own turn', () => {
    expect(nextVideoImages([], 'il', 2)).toEqual([{ key: 'cafe-card', seq: 0 }, { key: 'beach-clean', seq: 1 }]);
    const recent = [act('intl', 'gym-card', { video_seq: 4 }), act('il', 'bbq-clean', { video_seq: 3 }), act('il', 'cafe-card', { video_seq: 0 })];
    expect(nextVideoImages(recent, 'il', 2)).toEqual([{ key: 'gym-card', seq: 4 }, { key: 'soccer-clean', seq: 5 }]);
    expect(keys(nextVideoImages(recent, 'intl', 1))).toEqual(['soccer-clean']);
  });
  it('posts made in the same second (any order) never confuse the turn: the highest place wins', () => {
    const sameSecond = [act('il', 'beach-clean', { video_seq: 1 }), act('il', 'hardware-card', { video_seq: 2 }), act('il', 'cafe-card', { video_seq: 0 })];
    expect(keys(nextVideoImages(sameSecond, 'il', 1))).toEqual(['bbq-clean']);
    expect(keys(nextVideoImages([...sameSecond].reverse(), 'il', 1))).toEqual(['bbq-clean']);
  });
  it('after the last image it goes round again; 14 posts in a row use all 14 once', () => {
    expect(nextVideoImages([act('il', 'barber-clean', { video_seq: 13 })], 'il', 2)).toEqual([{ key: 'cafe-card', seq: 14 }, { key: 'beach-clean', seq: 15 }]);
    let actions: Action[] = []; const seen: string[] = [];
    for (let i = 0; i < 14; i += 1) { const [n] = nextVideoImages(actions, 'intl', 1); seen.push(n.key); actions = [act('intl', n.key, { video_seq: n.seq }), ...actions]; }
    expect(new Set(seen).size).toBe(14);
  });
  it('a post without a library image or with an unknown key does not move the turn; an image without a place falls back to the newest', () => {
    expect(keys(nextVideoImages([act('il'), act('il', 'nope'), act('il', 'hardware-card')], 'il', 1))).toEqual(['bbq-clean']);
  });
});

describe('the posts already waiting get their library images once (Owner 2026-11-29, L-22)', () => {
  const waiting = (id: string, market: string, network: string, created: string, extra: Record<string, unknown> = {}) =>
    ({ id, action_type: 'social_post', status: 'proposed', created_at: created, payload: { market, network, art: 'quote', ...extra } }) as unknown as Action;
  // ttimg1129 (Owner console 2026-11-29, typed incl. L-22: "גם פוסטי טיקטוק יקבלו את התמונה הבאה בתור מספריית הסרטונים, כולל פוסטי הטיקטוק שמחכים
  // לאישור או לפרסום (עדכון התמונה בלבד בשרת)"): the TikTok posts waiting or approved join the same turn; an approved one stays approved
  it('every waiting post of each market (Facebook / Instagram / TikTok) and every approved TikTok post, oldest first, in turn; nothing else is touched', async () => {
    const actions = [
      waiting('b', 'il', 'instagram', '2026-11-29T05:02:00Z'), waiting('a', 'il', 'facebook', '2026-11-29T05:02:00Z'), waiting('c', 'il', 'facebook', '2026-11-29T05:02:01Z'),
      waiting('e', 'intl', 'instagram', '2026-11-29T05:02:00Z'), waiting('t', 'il', 'tiktok', '2026-11-29T05:02:00Z'),
      waiting('s', 'il', 'facebook', '2026-11-29T05:02:00Z', { still_url: 'https://x.supabase.co/storage/v1/object/public/social-stills/il/1.jpg' }),
      waiting('done', 'il', 'facebook', '2026-11-29T05:02:00Z'), waiting('new', 'il', 'facebook', '2026-12-06T05:02:00Z'),
      waiting('has', 'intl', 'facebook', '2026-11-29T05:02:00Z', { video_image: 'gym-card', video_seq: 4 }),
      waiting('ta', 'intl', 'tiktok', '2026-11-15T09:17:00Z'), waiting('tp', 'il', 'tiktok', '2026-11-22T06:16:00Z'), waiting('tx', 'il', 'tiktok', '2026-11-22T06:16:00Z'),
    ];
    for (const i of [6, 9, 10]) (actions[i] as unknown as { status: string }).status = 'approved';
    (actions[11] as unknown as { status: string }).status = 'done';
    const updates: Record<string, Record<string, unknown>> = {}; const when: Record<string, string> = {};
    const n = await backfillLibraryImages({ updateAction: async (id: string, patch: Record<string, unknown>, w?: string) => { updates[id] = patch.payload as Record<string, unknown>; when[id] = String(w); } }, actions);
    expect(n).toBe(7);
    expect(Object.keys(updates).sort()).toEqual(['a', 'b', 'c', 'e', 't', 'ta', 'tp']);
    // il: tp (approved TikTok, 22/11) first, then a, b, t (same second, by id), then c
    expect(['tp', 'a', 'b', 't', 'c'].map((k) => updates[k].video_image)).toEqual(['cafe-card', 'beach-clean', 'hardware-card', 'bbq-clean', 'gym-card']);
    expect(['tp', 'a', 'b', 't', 'c'].map((k) => updates[k].video_seq)).toEqual([0, 1, 2, 3, 4]);
    // intl: after the placed post (4): ta (15/11) then e
    expect(updates.ta).toMatchObject({ video_image: 'soccer-clean', video_seq: 5, market: 'intl', network: 'tiktok', art: 'quote' });
    expect(updates.e).toMatchObject({ video_image: 'barber-card', video_seq: 6, market: 'intl', art: 'quote' });
    expect(when).toEqual({ a: 'proposed', b: 'proposed', c: 'proposed', e: 'proposed', t: 'proposed', ta: 'approved', tp: 'approved' });
  });
  it('a second look changes nothing (once)', async () => {
    const a = waiting('a', 'il', 'facebook', '2026-11-29T05:02:00Z', { video_image: 'cafe-card', video_seq: 0 });
    let calls = 0;
    expect(await backfillLibraryImages({ updateAction: async () => { calls += 1; } }, [a])).toBe(0);
    expect(calls).toBe(0);
  });
});

describe('a post carries its image; the publication sends it', () => {
  it('Facebook / Instagram / TikTok posts carry the library image (TikTok since ttimg1129)', () => {
    expect(postAction('k', 'w', ch('fb_il'), P, 0, { key: 'gym-card', seq: 4 }).payload).toMatchObject({ market: 'il', art: 'quote', video_image: 'gym-card', video_seq: 4 });
    expect(postAction('k', 'w', ch('ig_intl'), { ...P, channel: 'ig_intl' }, 0, { key: 'gym-card', seq: 0 }).payload).toMatchObject({ video_image: 'gym-card' });
    expect(postAction('k', 'w', ch('tt_il'), { ...P, channel: 'tt_il' }, 0, { key: 'gym-card', seq: 7 }).payload).toMatchObject({ network: 'tiktok', video_image: 'gym-card', video_seq: 7 });
    expect(postAction('k', 'w', ch('fb_il'), P, 0, { key: 'nope', seq: 0 }).payload).not.toHaveProperty('video_image');
    expect(postAction('k', 'w', ch('fb_il'), P, 0).payload).not.toHaveProperty('video_image');
  });
  it('the image that goes out: a stills ad first, then the library image in the market\'s language, else the illustration of an older post', () => {
    const still = 'https://abcdefgh.supabase.co/storage/v1/object/public/social-stills/il/123e4567-e89b-42d3-a456-426614174000.jpg';
    expect(postImage({ still_url: still, video_image: 'gym-card', market: 'il', art: 'quote' })).toBe(still);
    expect(postImage({ video_image: 'gym-card', market: 'il', art: 'quote' })).toBe('https://www.tekango.com/social/video/gym-card-he.jpg');
    expect(postImage({ video_image: 'gym-card', market: 'intl', art: 'quote' })).toBe('https://www.tekango.com/social/video/gym-card-en.jpg');
    expect(postImage({ market: 'il', art: 'pricing' })).toBe('https://www.tekango.com/social/art/pricing.jpg');
    expect(postImage({ video_image: 'nope', market: 'il', art: 'pricing' })).toBe('https://www.tekango.com/social/art/pricing.jpg');
  });
  it('the approval names the image too; an older post keeps the digest it had', () => {
    const old = { channel: 'fb_il', text: 't', hashtags: ['#a'], link: 'l', art: 'quote' };
    const s = JSON.stringify(['fb_il', 't', ['#a'], 'l', '', 'quote']);
    let h = 0x811c9dc5; for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    expect(socialPostDigest(old)).toBe(`${s.length}-${(h >>> 0).toString(16)}`);
    expect(socialPostDigest({ ...old, video_image: 'gym-card' })).not.toBe(socialPostDigest(old));
    expect(socialPostDigest({ ...old, video_image: 'gym-card' })).not.toBe(socialPostDigest({ ...old, video_image: 'cafe-card' }));
  });
});
