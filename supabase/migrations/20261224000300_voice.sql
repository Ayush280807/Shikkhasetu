-- Speaking instead of typing. The AI service turns a short recording into text. The recording is
-- never stored: not in this database, not in the files and not in a log.

-- Models ----------------------------------------------------------------------

-- Speech is paid by its length, so the input price of these two models is for one hour of it.
comment on table public.ai_models is
  'Prices are US dollars per million tokens, and per hour of speech for the two voice models. API keys are never stored here.';

insert into private.ai_presets (preset, slot, provider, model, input_usd, cached_usd, output_usd,
  max_input_tokens, max_output_tokens, min_similarity, is_enabled) values
  -- Free, but limited. Checked on 24 December 2026: https://console.groq.com/docs/speech-to-text
  ('groq', 'speech', 'compatible', 'whisper-large-v3', 0, 0, 0, 0, 0, 0, true),
  ('groq', 'speech_backup', 'compatible', 'whisper-large-v3-turbo', 0, 0, 0, 0, 0, 0, true),
  -- Checked on 24 December 2026: https://developers.openai.com/api/docs/pricing
  ('openai', 'speech', 'openai', 'gpt-transcribe', 0.27, 0, 0, 0, 0, 0, true),
  ('openai', 'speech_backup', 'openai', 'gpt-transcribe', 0.27, 0, 0, 0, 0, 0, false);
insert into public.ai_models (slot, provider, model, input_usd, cached_usd, output_usd,
    max_input_tokens, max_output_tokens, min_similarity, is_enabled)
  select slot, provider, model, input_usd, cached_usd, output_usd,
    max_input_tokens, max_output_tokens, min_similarity, is_enabled
  from private.ai_presets
  where slot in ('speech', 'speech_backup') and preset = case
    when exists (select 1 from public.ai_models where slot = 'default' and provider = 'openai') then 'openai' else 'groq' end;

-- How long a recording was. Nothing else about it is kept.
alter table public.ai_requests add column audio_seconds numeric(7, 1) not null default 0 check (audio_seconds >= 0);

-- Off until an administrator has tested it with the real service and switches it on.
alter table public.ai_limits alter column paused set default '{voice}';
update public.ai_limits set paused = paused || '{voice}'::text[] where not 'voice' = any (paused);

-- Agreement -------------------------------------------------------------------

alter table public.learning_preferences add column voice_consented_at timestamptz;
comment on column public.learning_preferences.voice_consented_at is
  'Recordings are sent to the AI service only while this is set. Clearing it withdraws the agreement.';
grant update (voice_consented_at) on public.learning_preferences to authenticated;

-- What a page needs to know about the AI. The voice is null while nobody can use it.
create or replace function public.my_ai_usage() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'per_day', coalesce((select per_day from public.ai_allowances where user_id = (select auth.uid())), l.per_day),
    'used_today', (
      select count(*) from public.ai_requests where user_id = (select auth.uid()) and is_counted
        and status <> 'failed' and created_at >= date_trunc('day', now(), 'Asia/Kolkata')),
    'is_enabled', l.is_enabled, 'paused', l.paused,
    'voice', case when l.is_enabled and not 'voice' = any (l.paused) then (
      select m.provider from public.ai_models m where m.slot in ('speech', 'speech_backup') and m.is_enabled
      order by m.slot limit 1) end)
  from public.ai_limits l;
$$;
