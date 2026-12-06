-- Owner-only Telegram reminder. Run as postgres after creating these Vault secrets
-- through the Supabase Vault UI (never put their values in this file):
--   pocketbee_reminder_bot_token: token for the existing Mini App bot
--   pocketbee_reminder_chat_id: verified owner's private Telegram chat ID
-- The cron schedule is 22:00 Asia/Kuala_Lumpur, which is 14:00 UTC year-round.
begin;

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
create schema if not exists pocketbee_private;
revoke all on schema pocketbee_private from public, anon, authenticated, service_role;

create or replace function pocketbee_private.send_daily_spending_reminder()
returns bigint
language plpgsql
security invoker
set search_path = pg_catalog, pg_temp
as $function$
declare
  bot_token text;
  chat_id text;
  request_id bigint;
begin
  select decrypted_secret into strict bot_token from vault.decrypted_secrets
    where name = 'pocketbee_reminder_bot_token';
  select decrypted_secret into strict chat_id from vault.decrypted_secrets
    where name = 'pocketbee_reminder_chat_id';
  if bot_token !~ '^[0-9]+:[A-Za-z0-9_-]+$' or chat_id !~ '^[1-9][0-9]*$' then
    raise exception 'Invalid reminder configuration';
  end if;

  select net.http_post(
    url := 'https://api.telegram.org/bot' || bot_token || '/sendMessage',
    headers := '{"Content-Type":"application/json"}'::jsonb,
    body := jsonb_build_object(
      'chat_id', chat_id,
      'text', '🐝 Time for your daily money check-in. Add today’s spending to pocketbee.',
      'reply_markup', jsonb_build_object('inline_keyboard', jsonb_build_array(
        jsonb_build_array(jsonb_build_object(
          'text', 'Update my spending',
          'web_app', jsonb_build_object('url', 'https://pocket-plan-pi.vercel.app')
        ))
      ))
    ),
    timeout_milliseconds := 10000
  ) into request_id;
  return request_id;
end;
$function$;

revoke all on function pocketbee_private.send_daily_spending_reminder()
  from public, anon, authenticated, service_role;

do $check$
begin
  if current_setting('cron.timezone', true) not in ('GMT', 'UTC', 'Etc/UTC') then
    raise exception 'Cron must use UTC before activating the 14:00 reminder';
  end if;
  if (select count(*) from vault.decrypted_secrets where
      name in ('pocketbee_reminder_bot_token', 'pocketbee_reminder_chat_id')) <> 2 then
    raise exception 'Create both reminder Vault secrets before activation';
  end if;
end;
$check$;

-- Re-running updates this named job rather than adding another owner's job.
select cron.schedule(
  'pocketbee-owner-daily-spending-reminder',
  '0 14 * * *',
  $$select pocketbee_private.send_daily_spending_reminder();$$
);
commit;

-- Send one test, in a separate transaction so pg_net can dispatch it:
-- select pocketbee_private.send_daily_spending_reminder();
-- Then inspect only its response, not the request queue (URLs contain a token):
-- select status_code, timed_out, content::jsonb->>'ok' as telegram_ok,
--   content::jsonb->>'description' as description
-- from net._http_response where id = <returned_request_id>;
-- HTTP 200 and telegram_ok = true confirm Telegram accepted the message.
-- Cron success alone only confirms the HTTP request was queued.

-- Verify active schedule:
-- select jobname, schedule, active from cron.job
-- where jobname = 'pocketbee-owner-daily-spending-reminder';

-- Pause without deleting configuration:
-- select cron.alter_job(jobid, active := false) from cron.job
-- where jobname = 'pocketbee-owner-daily-spending-reminder';
-- Remove the schedule:
-- select cron.unschedule('pocketbee-owner-daily-spending-reminder');
