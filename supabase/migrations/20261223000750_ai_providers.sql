-- More than one AI service: a backup model, a model for pictures and a free search model.

alter table public.ai_models drop constraint ai_models_slot_check;
alter table public.ai_models drop constraint ai_models_provider_check;
alter table public.ai_models
  add constraint ai_models_slot_check check (slot in ('default', 'advanced', 'backup', 'vision', 'embedding')),
  add constraint ai_models_provider_check check (
    provider in ('openai', 'compatible') or (provider = 'builtin' and slot = 'embedding')),
  add column max_input_tokens int not null default 0 check (max_input_tokens between 0 and 1000000),
  add column min_similarity numeric(3, 2) not null default 0 check (min_similarity between 0 and 1);
comment on column public.ai_models.max_input_tokens is 'Free plans accept only a little text in a minute. 0 means no limit.';
comment on column public.ai_models.min_similarity is 'Search only. Sources less similar than this are ignored. Every model has its own scale.';
grant update (max_input_tokens, min_similarity) on public.ai_models to authenticated;

-- Settings that belong together, so an administrator can change the service in one step.
create table private.ai_presets (
  preset text not null check (preset in ('groq', 'openai')),
  like public.ai_models including defaults including constraints,
  primary key (preset, slot)
);
insert into private.ai_presets (preset, slot, provider, model, input_usd, cached_usd, output_usd,
  max_input_tokens, max_output_tokens, min_similarity, is_enabled) values
  -- Groq's free plan allows each model 8,000 tokens a minute, and counts the longest possible
  -- answer in advance. Checked on 23 December 2026: https://console.groq.com/docs/rate-limits
  ('groq', 'default', 'compatible', 'openai/gpt-oss-120b', 0, 0, 0, 5000, 2500, 0, true),
  ('groq', 'advanced', 'compatible', 'openai/gpt-oss-120b', 0, 0, 0, 3900, 4000, 0, true),
  ('groq', 'backup', 'compatible', 'openai/gpt-oss-20b', 0, 0, 0, 3900, 4000, 0, true),
  ('groq', 'vision', 'compatible', 'qwen/qwen3.8-27b', 0, 0, 0, 4500, 3000, 0, true),
  -- Built into Supabase. It understands English only.
  ('groq', 'embedding', 'builtin', 'gte-small', 0, 0, 0, 0, 0, 0.8, true),
  -- Prices from OpenAI's official pricing page, checked on 23 December 2026.
  ('openai', 'default', 'openai', 'gpt-6-luna', 0.10, 0.01, 0.50, 0, 4000, 0, true),
  ('openai', 'advanced', 'openai', 'gpt-6.1-terra', 1.00, 0.05, 5.00, 0, 8000, 0, true),
  ('openai', 'backup', 'openai', 'gpt-6-luna', 0.10, 0.01, 0.50, 0, 4000, 0, false),
  ('openai', 'vision', 'openai', 'gpt-6-luna', 0.10, 0.01, 0.50, 0, 4000, 0, true),
  ('openai', 'embedding', 'openai', 'text-embedding-3-large', 0.13, 0.13, 0, 0, 0, 0.3, true);

create function private.apply_ai_preset(p_preset text) returns void
language sql set search_path = '' as $$
  insert into public.ai_models (slot, provider, model, input_usd, cached_usd, output_usd,
    max_input_tokens, max_output_tokens, min_similarity, is_enabled)
  select slot, provider, model, input_usd, cached_usd, output_usd,
    max_input_tokens, max_output_tokens, min_similarity, is_enabled
  from private.ai_presets where preset = p_preset
  on conflict (slot) do update set provider = excluded.provider, model = excluded.model,
    input_usd = excluded.input_usd, cached_usd = excluded.cached_usd, output_usd = excluded.output_usd,
    max_input_tokens = excluded.max_input_tokens, max_output_tokens = excluded.max_output_tokens,
    min_similarity = excluded.min_similarity, is_enabled = excluded.is_enabled;
$$;

create function public.use_ai_preset(p_preset text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role('admin');
  if not exists (select 1 from private.ai_presets where preset = p_preset) then
    raise exception 'Choose one of the listed services.' using errcode = '22023';
  end if;
  perform private.apply_ai_preset(p_preset);
end;
$$;
grant execute on function public.use_ai_preset(text) to authenticated;

select private.apply_ai_preset('groq');
-- The whole platform shares about 100 free answers a day from each model.
update public.ai_limits set per_minute = 4, per_day = 20, per_month = 300;

-- The estimate is now made here, after the model has been chosen.
drop function public.begin_ai_request(uuid, text, text, text, numeric);
create function public.begin_ai_request(p_user uuid, p_key text, p_purpose text, p_slot text, p_input int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  l public.ai_limits;
  m public.ai_models;
  used record;
  spent numeric;
  estimate numeric;
  new_id bigint;
  chosen text := p_slot;
begin
  perform pg_advisory_xact_lock(724001);
  -- Administrators need no study profile, for example to process documents.
  if not exists (select 1 from public.profiles p where p.id = p_user and p.status = 'active'
      and (p.onboarded_at is not null
        or exists (select 1 from public.user_roles r where r.user_id = p.id and r.role = 'admin'))) then
    return jsonb_build_object('error', 'account');
  end if;
  select * into l from public.ai_limits;
  if not l.is_enabled then return jsonb_build_object('error', 'disabled'); end if;
  if exists (select 1 from public.ai_requests where user_id = p_user and request_key = p_key) then
    return jsonb_build_object('error', 'duplicate');
  end if;

  select count(*) filter (where created_at > now() - interval '1 minute') as minute,
         count(*) filter (where created_at >= date_trunc('day', now(), 'Asia/Kolkata')) as day,
         count(*) filter (where created_at >= date_trunc('day', now(), 'Asia/Kolkata') and slot = 'advanced') as advanced,
         count(*) as month
    into used from public.ai_requests
    where user_id = p_user and is_counted and status <> 'failed' and created_at >= date_trunc('month', now(), 'Asia/Kolkata') - interval '1 minute';
  if p_purpose not in ('search', 'summary', 'ingest') then
    if used.minute >= l.per_minute then return jsonb_build_object('error', 'minute'); end if;
    if used.day >= l.per_day then return jsonb_build_object('error', 'day'); end if;
    if used.month >= l.per_month then return jsonb_build_object('error', 'month'); end if;
  end if;

  if chosen = 'advanced' and used.advanced >= l.advanced_per_day then chosen := 'default'; end if;
  select * into m from public.ai_models where slot = chosen and is_enabled;
  if m.slot is null and chosen in ('advanced', 'vision') then
    select * into m from public.ai_models where slot = 'default' and is_enabled;
  end if;
  if m.slot is null then return jsonb_build_object('error', 'disabled'); end if;

  -- Longer input than the model takes is shortened before it is sent.
  estimate := (least(p_input, coalesce(nullif(m.max_input_tokens, 0), p_input)) * m.input_usd
    + m.max_output_tokens * m.output_usd) / 1000000;
  select coalesce(sum(cost_usd), 0) into spent from public.ai_requests where created_at >= date_trunc('month', now(), 'Asia/Kolkata');
  -- A free model may answer even when the money for this month has been used.
  if estimate > 0 and spent + estimate > l.monthly_budget_usd then return jsonb_build_object('error', 'budget'); end if;

  insert into public.ai_requests (user_id, request_key, purpose, slot, provider, model, cost_usd)
  values (p_user, p_key, p_purpose, m.slot, m.provider, m.model, estimate) returning id into new_id;
  return jsonb_build_object('id', new_id, 'model', to_jsonb(m));
end;
$$;
grant execute on function public.begin_ai_request(uuid, text, text, text, int) to service_role;
