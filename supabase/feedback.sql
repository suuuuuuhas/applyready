-- Additive ApplyReady objects only. Existing Om Vaani tables/policies are untouched.
create table if not exists public.applyready_rule_reports (
  id uuid primary key,
  created_at timestamptz not null default now(),
  pack_id text not null,
  target_id text not null,
  pack_version text not null,
  reason text not null check (reason in ('portal_rejected','requirements_changed','source_broken','other')),
  app_version text not null,
  is_test boolean not null default false
);
create index if not exists applyready_reports_created_at on public.applyready_rule_reports(created_at);
alter table public.applyready_rule_reports enable row level security;
revoke all on public.applyready_rule_reports from anon, authenticated;

create or replace function public.submit_applyready_report(
  p_request_id uuid, p_pack_id text, p_target_id text,
  p_pack_version text, p_reason text, p_app_version text
) returns uuid language plpgsql security definer set search_path = '' as $$
begin
  if p_request_id is null or p_pack_id is null or p_target_id is null or p_pack_version is null or p_reason is null or p_app_version is null then raise exception 'invalid_report'; end if;
  if p_reason not in ('portal_rejected','requirements_changed','source_broken','other') then raise exception 'invalid_report'; end if;
  if p_pack_version <> '1.0.0' or p_app_version <> '0.3.0' then raise exception 'invalid_report'; end if;
  if not (
    (p_pack_id='telangana-epass-fresh-2026-27' and p_target_id='epass-photo-max-30kb') or
    (p_pack_id='tg-eapcet-images-2026' and p_target_id in ('eapcet-photo','eapcet-signature')) or
    (p_pack_id='neet-ug-images-2026' and p_target_id in ('neet-ug-images-2026-photo','neet-ug-images-2026-signature')) or
    (p_pack_id='cuet-ug-images-2026' and p_target_id in ('cuet-ug-images-2026-photo','cuet-ug-images-2026-signature'))
  ) then raise exception 'invalid_report'; end if;
  perform pg_catalog.pg_advisory_xact_lock(71824031);
  if exists(select 1 from public.applyready_rule_reports where id=p_request_id) then return p_request_id; end if;
  if (select count(*) from public.applyready_rule_reports where created_at >= current_date) >= 200 then raise exception 'feedback_daily_limit_reached'; end if;
  insert into public.applyready_rule_reports(id,pack_id,target_id,pack_version,reason,app_version)
    values(p_request_id,p_pack_id,p_target_id,p_pack_version,p_reason,p_app_version);
  return p_request_id;
end;
$$;
revoke all on function public.submit_applyready_report(uuid,text,text,text,text,text) from public;
grant execute on function public.submit_applyready_report(uuid,text,text,text,text,text) to anon;
comment on table public.applyready_rule_reports is 'Opt-in rule metadata only. No student images, document text, identifiers, filenames, IP addresses or contact data. Test reports are labeled separately.';
