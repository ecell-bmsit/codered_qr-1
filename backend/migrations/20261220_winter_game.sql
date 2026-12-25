-- Apply in Supabase SQL editor before enabling the Winter Village competition.
create table if not exists public.winter_event (
 id integer primary key check(id=1), started_at timestamptz, ends_at timestamptz, finalized_at timestamptz,
 notice_text text, notice_until timestamptz
);
insert into public.winter_event(id) values(1) on conflict do nothing;
create table if not exists public.winter_submissions (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.participants(id),
 task_id uuid not null references public.tasks(id), proof_text text not null check(length(proof_text) between 1 and 2000),
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 points integer not null default 0, review_note text, verified_by uuid, verified_at timestamptz,
 created_at timestamptz not null default now(), unique(user_id,task_id)
);
alter table public.winter_event enable row level security;
alter table public.winter_submissions enable row level security;
create or replace function public.winter_action(action text, actor uuid, submission uuid default null, note text default null)
returns void language plpgsql security definer set search_path=public as $$
declare e winter_event; s winter_submissions;
begin
 select * into e from winter_event where id=1 for update;
 if action='start' then
  if e.started_at is not null then raise exception 'Event already started'; end if;
  update winter_event set started_at=now(),ends_at=now()+interval '24 hours' where id=1;
 elsif action='finalize' then
  if e.ends_at is null or now()<e.ends_at then raise exception 'The countdown must finish first'; end if;
  if exists(select 1 from winter_submissions where status='pending') then raise exception 'Review all pending proofs first'; end if;
  update winter_event set finalized_at=coalesce(finalized_at,now()) where id=1;
 elsif action in ('approved','rejected') then
  if e.finalized_at is not null then raise exception 'Results are final'; end if;
  select * into s from winter_submissions where id=submission and status='pending' for update;
  if not found then raise exception 'Proof already reviewed or missing'; end if;
  update winter_submissions set status=action,review_note=note,verified_by=actor,verified_at=now(),
  points=case when action='approved' then greatest(0,coalesce((select points from tasks where id=s.task_id),0)) else 0 end where id=submission;
 else raise exception 'Unknown action'; end if;
end $$;
revoke all on function public.winter_action(text,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.winter_action(text,uuid,uuid,text) to service_role;
create or replace function public.winter_submission_window() returns trigger language plpgsql set search_path=public as $$
declare e winter_event;
begin
 select * into e from winter_event where id=1 for share;
 if e.started_at is null or now()<e.started_at or now()>=e.ends_at or e.finalized_at is not null then raise exception 'Challenge submissions are closed'; end if;
 return new;
end $$;
drop trigger if exists winter_submission_window on public.winter_submissions;
create trigger winter_submission_window before insert on public.winter_submissions for each row execute function public.winter_submission_window();

insert into public.tasks(id,title,description,points,category,proof_type,requires_proof) values
('c0260000-0000-4000-8000-000000000001','Meet your winter neighbours','Meet a participant from another team. Share their participant ID and one thing you learned about their project.',50,'social','text',true),
('c0260000-0000-4000-8000-000000000002','Ship a little magic','Build a working feature during the hackathon. Submit a public demo or commit link and describe your contribution.',100,'technical','link',true),
('c0260000-0000-4000-8000-000000000003','Give the gift of feedback','Try another team’s demo. Submit their team name and two specific, useful pieces of feedback you shared.',75,'general','text',true)
on conflict(id) do nothing;
