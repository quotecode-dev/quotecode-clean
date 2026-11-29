// Owner console 2026-11-29, typed (L-22): "מאשר שינוי ב-L-22: כל פוסט חדש של מאמר יקבל את התמונה הבאה בתור מספריית התמונות מהסרטונים, בלי חזרה עד
// שכולן שומשו, כולל העלאת הפונקציה לשרת ושחרור עד הלייב, בלי לפרסם שום פוסט". The library of the social posts: a frame of each of our seven video
// scenes, with the "10 free quotes" card or clean with the logo, one copy per language under public/social/video/<key>-<he|en>.jpg. The same
// list as the agents-room function (supabase/functions/agents-room/social.ts VIDEO_IMAGES; social.test.ts pins the two equal).
export const VIDEO_IMAGES = Object.freeze(['cafe-card', 'beach-clean', 'hardware-card', 'bbq-clean', 'gym-card', 'soccer-clean', 'barber-card',
  'cafe-clean', 'beach-card', 'hardware-clean', 'bbq-card', 'gym-clean', 'soccer-card', 'barber-clean']);

// the site path of a post's library image in its market's language; null when the post has none (older posts, stills-folder ads)
export function videoImagePath(key, market) {
  if (!VIDEO_IMAGES.includes(String(key ?? '')) || (market !== 'il' && market !== 'intl')) return null;
  return `/social/video/${key}-${market === 'il' ? 'he' : 'en'}.jpg`;
}
