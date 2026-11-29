// Owner console 2026-11-29, typed (L-22): "מאשר שינוי ב-L-22: כל פוסט חדש של מאמר יקבל את התמונה הבאה בתור מספריית התמונות מהסרטונים, בלי חזרה עד
// שכולן שומשו, כולל העלאת הפונקציה לשרת ושחרור עד הלייב, בלי לפרסם שום פוסט". The library of our seven video scenes (with the card / clean), one
// copy per language; every new Facebook / Instagram post takes the next image of its market; nothing is published by the run.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VIDEO_IMAGES, videoImageUrl, nextVideoImages, postImage, postAction, CHANNELS, type Post } from './social.ts';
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
  it('starts at the first; after the newest used image of the same market; the other market has its own turn', () => {
    expect(nextVideoImages([], 'il', 2)).toEqual(['cafe-card', 'beach-clean']);
    const recent = [act('intl', 'gym-card'), act('il', 'bbq-clean'), act('il', 'cafe-card')]; // newest first
    expect(nextVideoImages(recent, 'il', 2)).toEqual(['gym-card', 'soccer-clean']);
    expect(nextVideoImages(recent, 'intl', 1)).toEqual(['soccer-clean']);
  });
  it('after the last image it goes round again; 14 posts in a row use all 14 once', () => {
    expect(nextVideoImages([act('il', 'barber-clean')], 'il', 2)).toEqual(['cafe-card', 'beach-clean']);
    let actions: Action[] = []; const seen: string[] = [];
    for (let i = 0; i < 14; i += 1) { const [k] = nextVideoImages(actions, 'intl', 1); seen.push(k); actions = [act('intl', k), ...actions]; }
    expect(new Set(seen).size).toBe(14);
  });
  it('a post without a library image (an older post, a stills ad) or an unknown key does not move the turn', () => {
    expect(nextVideoImages([act('il'), act('il', 'nope'), act('il', 'hardware-card')], 'il', 1)).toEqual(['bbq-clean']);
  });
});

describe('a post carries its image; the publication sends it', () => {
  it('Facebook / Instagram posts carry the library image; a TikTok post (a video) does not', () => {
    expect(postAction('k', 'w', ch('fb_il'), P, 0, 'gym-card').payload).toMatchObject({ market: 'il', art: 'quote', video_image: 'gym-card' });
    expect(postAction('k', 'w', ch('ig_intl'), { ...P, channel: 'ig_intl' }, 0, 'gym-card').payload).toMatchObject({ video_image: 'gym-card' });
    expect(postAction('k', 'w', ch('tt_il'), { ...P, channel: 'tt_il' }, 0, 'gym-card').payload).not.toHaveProperty('video_image');
    expect(postAction('k', 'w', ch('fb_il'), P, 0, 'nope').payload).not.toHaveProperty('video_image');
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
