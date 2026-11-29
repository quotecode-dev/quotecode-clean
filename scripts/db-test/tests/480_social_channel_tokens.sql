-- TikTok account tokens (20261130100000, Owner console 2026-11-30, L-22). Disposable postgres:17 harness ONLY. ONE transaction, rolled back.
-- Proves: RLS enabled and forced, no policy at all; anon and authenticated have NO privilege (not even select); the service role (the
-- agents-room Edge Function) has select / insert / update / delete; only the two TikTok accounts; bounded fields; one row per account.
BEGIN;
SELECT tst.seed();

DO $$
BEGIN
  PERFORM tst.ok((SELECT relrowsecurity AND relforcerowsecurity FROM pg_class WHERE oid = 'public.social_channel_tokens'::regclass), 'RLS enabled and forced on public.social_channel_tokens');
  PERFORM tst.ok(NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'social_channel_tokens'), 'no policy: no client role ever reads a row');
  PERFORM tst.ok(NOT has_table_privilege('anon', 'public.social_channel_tokens', 'select') AND NOT has_table_privilege('anon', 'public.social_channel_tokens', 'insert')
    AND NOT has_table_privilege('anon', 'public.social_channel_tokens', 'update') AND NOT has_table_privilege('anon', 'public.social_channel_tokens', 'delete'), 'anon has no table privilege');
  PERFORM tst.ok(NOT has_table_privilege('authenticated', 'public.social_channel_tokens', 'select') AND NOT has_table_privilege('authenticated', 'public.social_channel_tokens', 'insert')
    AND NOT has_table_privilege('authenticated', 'public.social_channel_tokens', 'update') AND NOT has_table_privilege('authenticated', 'public.social_channel_tokens', 'delete'), 'authenticated has no table privilege');
  PERFORM tst.ok(has_table_privilege('service_role', 'public.social_channel_tokens', 'select') AND has_table_privilege('service_role', 'public.social_channel_tokens', 'insert')
    AND has_table_privilege('service_role', 'public.social_channel_tokens', 'update') AND has_table_privilege('service_role', 'public.social_channel_tokens', 'delete'), 'service_role has select / insert / update / delete');
END $$;

-- the Edge Function's role: one row per TikTok account, upsert on the channel
SET LOCAL ROLE service_role;
DO $$
DECLARE v_n int;
BEGIN
  INSERT INTO public.social_channel_tokens (channel, open_id, display_name, access_token, refresh_token, scope, access_expires_at, refresh_expires_at)
    VALUES ('tt_il', 'open-1', 'Tekango', 'v1.aaaaaaaaaaaa.bbbbbbbbbbbb', 'v1.cccccccccccc.dddddddddddd', 'user.info.basic,video.publish', now() + interval '1 day', now() + interval '365 days');
  INSERT INTO public.social_channel_tokens (channel, access_token, refresh_token, access_expires_at)
    VALUES ('tt_il', 'v1.eeeeeeeeeeee.ffffffffffff', 'v1.gggggggggggg.hhhhhhhhhhhh', now() + interval '1 day')
    ON CONFLICT (channel) DO UPDATE SET access_token = EXCLUDED.access_token, refresh_token = EXCLUDED.refresh_token, access_expires_at = EXCLUDED.access_expires_at;
  SELECT pg_catalog.count(*) INTO v_n FROM public.social_channel_tokens;
  PERFORM tst.ok(v_n = 1 AND (SELECT access_token FROM public.social_channel_tokens WHERE channel = 'tt_il') = 'v1.eeeeeeeeeeee.ffffffffffff', 'one row per account; the upsert replaces the tokens');
  BEGIN
    INSERT INTO public.social_channel_tokens (channel, access_token, refresh_token, access_expires_at) VALUES ('fb_il', 'v1.aaaaaaaaaaaa', 'v1.bbbbbbbbbbbb', now());
    PERFORM tst.ok(false, 'a channel that is not a TikTok account is refused');
  EXCEPTION WHEN check_violation THEN PERFORM tst.ok(true, 'a channel that is not a TikTok account is refused');
  END;
  BEGIN
    INSERT INTO public.social_channel_tokens (channel, access_token, refresh_token, access_expires_at) VALUES ('tt_intl', 'short', 'v1.bbbbbbbbbbbb', now());
    PERFORM tst.ok(false, 'a token shorter than 10 characters is refused');
  EXCEPTION WHEN check_violation THEN PERFORM tst.ok(true, 'a token shorter than 10 characters is refused');
  END;
END $$;
RESET ROLE;

-- a signed-in user sees nothing and cannot write
SELECT tst.login('00000000-0000-4000-8000-00000000000a');
DO $$
BEGIN
  BEGIN
    PERFORM 1 FROM public.social_channel_tokens;
    PERFORM tst.ok(false, 'authenticated cannot read the tokens');
  EXCEPTION WHEN insufficient_privilege THEN PERFORM tst.ok(true, 'authenticated cannot read the tokens');
  END;
END $$;

ROLLBACK;
