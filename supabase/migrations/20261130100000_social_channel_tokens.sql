-- ============================================================================================================================
-- 20261130100000_social_channel_tokens.sql
-- tekango-migration-contract: mode=transaction replay=required
--
-- TikTok automatic posting (Owner console 2026-11-30, typed: "מאשר שינוי ב-L-22: בניית פרסום אוטומטי לטיקטוק בחדר הסוכנים לשני החשבונות,
-- בדיקה בסביבת הניסיון של טיקטוק, השלמת פרטי האפליקציה בפורטל המפתחים, סרטון הדגמה והגשה לבדיקה של טיקטוק, כולל שחרור עד הלייב, בלי לפרסם
-- שום סרטון לציבור בלי אישור"). Forward-only.
--
--   public.social_channel_tokens  one row per connected TikTok account (tt_il / tt_intl): the account's TikTok open id and display name,
--                                 and its access / refresh tokens ENCRYPTED by the agents-room Edge Function (AES-GCM, a key derived from
--                                 the app's client secret - the same design as expense_mail_tokens, 20261023100000). Written and read by
--                                 the Edge Function only (service role); no client, anon or authenticated access at all.
-- Re-runnable (IF NOT EXISTS / idempotent statements). Rollback of THIS file: DROP TABLE public.social_channel_tokens;
-- ============================================================================================================================

CREATE TABLE IF NOT EXISTS public.social_channel_tokens (
  channel             text        PRIMARY KEY CHECK (channel IN ('tt_il', 'tt_intl')),
  open_id             text        NOT NULL DEFAULT '' CHECK (length(open_id) <= 200),
  display_name        text        NOT NULL DEFAULT '' CHECK (length(display_name) <= 120),
  access_token        text        NOT NULL CHECK (length(access_token) BETWEEN 10 AND 8000),
  refresh_token       text        NOT NULL CHECK (length(refresh_token) BETWEEN 10 AND 8000),
  scope               text        NOT NULL DEFAULT '' CHECK (length(scope) <= 300),
  access_expires_at   timestamptz NOT NULL,
  refresh_expires_at  timestamptz NULL,
  updated_at          timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.social_channel_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_channel_tokens FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.social_channel_tokens FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.social_channel_tokens TO service_role;
