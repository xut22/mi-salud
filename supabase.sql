-- Se ejecuta una sola vez en Supabase → SQL Editor. El registro de usuarios nuevos debe quedar desactivado.
create table public.records (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  store text not null,
  id text not null,
  data jsonb,
  deleted boolean not null default false,
  changed_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  primary key (user_id, store, id)
);
create index on public.records (user_id, synced_at);

create function public.set_synced_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.synced_at = now();
  return new;
end $$;
create trigger records_synced before insert or update on public.records
  for each row execute function public.set_synced_at();

alter table public.records enable row level security;
grant select, insert, update, delete on public.records to authenticated;
create policy "solo mis datos" on public.records for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

insert into storage.buckets (id, name, public) values ('adjuntos', 'adjuntos', false);
create policy "solo mis archivos" on storage.objects for all to authenticated
  using (bucket_id = 'adjuntos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'adjuntos' and (storage.foldername(name))[1] = (select auth.uid())::text);
