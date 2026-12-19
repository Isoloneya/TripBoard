create schema if not exists private;
grant usage on schema private to authenticated,anon;

create table public.trips (
 id uuid primary key default gen_random_uuid(),
 name text not null check(length(trim(name)) between 2 and 100),
 starts_on date not null, ends_on date not null check(ends_on-starts_on between 0 and 59),
 currency text not null check(currency ~ '^[A-Z]{3}$'),
 share_token uuid unique
);
create table public.trip_members (
 trip_id uuid references public.trips on delete cascade,
 user_id uuid references auth.users,
 role text not null check(role in ('owner','editor','viewer')),
 label text not null, primary key(trip_id,user_id)
);
create unique index single_owner on public.trip_members(trip_id) where role='owner';
create index member_lookup on public.trip_members(user_id);
create table public.invites (
 token uuid primary key default gen_random_uuid(), trip_id uuid not null references public.trips on delete cascade,
 role text not null check(role in ('editor','viewer')),
 expires_at timestamptz not null default now()+interval '7 days'
);
create index invites_trip on public.invites(trip_id);
create table public.places (
 id uuid primary key default gen_random_uuid(), trip_id uuid not null references public.trips on delete cascade,
 day int not null check(day between 1 and 60), position int not null check(position>0),
 name text not null check(length(trim(name)) between 1 and 100),
 lat double precision not null check(lat between -90 and 90),
 lng double precision not null check(lng between -180 and 180),
 note text not null check(length(note)<=2000), cost numeric(12,2) not null check(cost between 0 and 10000000),
 visit_time text not null check(visit_time='' or visit_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
 unique(trip_id,day,position) deferrable initially deferred
);
create table public.expenses (
 id uuid primary key default gen_random_uuid(),trip_id uuid not null references public.trips on delete cascade,
 paid_by uuid not null, amount numeric(12,2) not null check(amount>0 and amount<=10000000),
 category text not null check(length(trim(category)) between 1 and 100),description text not null check(length(description)<=500),
 foreign key(trip_id,paid_by) references public.trip_members deferrable initially deferred,unique(trip_id,id)
);
create index paid_lookup on public.expenses(trip_id,paid_by);
create table public.expense_shares (
 trip_id uuid not null, expense_id uuid not null, user_id uuid not null, share numeric(12,2) not null check(share>=0),
 primary key(expense_id,user_id),foreign key(trip_id,expense_id) references public.expenses(trip_id,id) on delete cascade,
 foreign key(trip_id,user_id) references public.trip_members deferrable initially deferred
);
create index shares_lookup on public.expense_shares(trip_id,user_id);
create table public.checklist_items (
 id uuid primary key default gen_random_uuid(),trip_id uuid not null references public.trips on delete cascade,
 title text not null check(length(trim(title)) between 1 and 100),assignee uuid,checked boolean not null,
 foreign key(trip_id,assignee) references public.trip_members deferrable initially deferred
);
create index items_lookup on public.checklist_items(trip_id,assignee);

create function private.my_role(t uuid) returns text stable language sql security definer set search_path='' as $$
 select role from public.trip_members where trip_id=t and user_id=(select auth.uid())
$$;
alter table public.trips enable row level security;
revoke all on public.trips from anon,authenticated,public;
grant select(id,name,starts_on,ends_on,currency) on public.trips to authenticated;
create policy read_member on public.trips for select to authenticated using (private.my_role(id) is not null);
alter table public.trip_members enable row level security;
revoke all on public.trip_members from anon,authenticated,public;
grant select on public.trip_members to authenticated;
create policy read_member on public.trip_members for select to authenticated using (private.my_role(trip_id) is not null);
alter table public.places enable row level security;
revoke all on public.places from anon,authenticated,public;
grant select on public.places to authenticated;
create policy read_member on public.places for select to authenticated using (private.my_role(trip_id) is not null);
alter table public.expenses enable row level security;
revoke all on public.expenses from anon,authenticated,public;
grant select on public.expenses to authenticated;
create policy read_member on public.expenses for select to authenticated using (private.my_role(trip_id) is not null);
alter table public.expense_shares enable row level security;
revoke all on public.expense_shares from anon,authenticated,public;
grant select on public.expense_shares to authenticated;
create policy read_member on public.expense_shares for select to authenticated using (private.my_role(trip_id) is not null);
alter table public.checklist_items enable row level security;
revoke all on public.checklist_items from anon,authenticated,public;
grant select on public.checklist_items to authenticated;
create policy read_member on public.checklist_items for select to authenticated using (private.my_role(trip_id) is not null);
alter table public.invites enable row level security;
revoke all on public.invites from anon,authenticated,public;
grant select on public.invites to authenticated;
create policy read_member on public.invites for select to authenticated using (private.my_role(trip_id) ='owner');

create function private.plan(t uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select (to_jsonb(a)-'share_token')||jsonb_build_object('places',coalesce((
 select jsonb_agg(to_jsonb(p)-'trip_id' order by day,position) from public.places p where trip_id=t),'[]'))
 from public.trips a where id=t
$$;
create function private.read_board(t uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select private.plan(t)||jsonb_build_object(
 'members',(select jsonb_agg(to_jsonb(m) order by role='owner' desc,label) from public.trip_members m where trip_id=t),
 'expenses',coalesce((select jsonb_agg(to_jsonb(e)||jsonb_build_object('shares',(select jsonb_agg(to_jsonb(s)) from public.expense_shares s where expense_id=e.id))) from public.expenses e where trip_id=t),'[]'),
 'items',coalesce((select jsonb_agg(to_jsonb(i) order by title) from public.checklist_items i where trip_id=t),'[]'),
 'share_token',case when private.my_role(t)='owner' then share_token end,
 'invites',coalesce((select jsonb_agg(to_jsonb(i)) from public.invites i where trip_id=t and private.my_role(t)='owner' and expires_at>now()),'[]'))
 from public.trips where id=t and private.my_role(t) is not null
$$;
create function private.published(k uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select private.plan(id) from public.trips where share_token=k
$$;
create function public.public_trip(token uuid) returns jsonb language sql stable set search_path='' as $$select private.published(token)$$;
create function public.read_board(t uuid) returns jsonb language sql stable set search_path='' as $$select private.read_board(t)$$;
create function public.trip_balance(trip_id uuid) returns table(user_id uuid,paid numeric,balance numeric) language sql stable set search_path='' as $$
 select m.user_id,p.total,p.total-coalesce((select sum(s.share) from public.expense_shares s where s.trip_id=$1 and s.user_id=m.user_id),0)
 from public.trip_members m cross join lateral (select coalesce(sum(e.amount),0) total from public.expenses e where e.trip_id=$1 and e.paid_by=m.user_id) p where m.trip_id=$1
$$;

create function private.change_board(op text,t uuid,p jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); r text; k uuid:=(p->>'id')::uuid; d int; pos int; a uuid[]; b uuid[]; cents bigint; n int;
 inv public.invites;
begin
 if u is null or op is null then raise exception 'denied'; end if;
 if op='create' then
 insert into public.trips(name,starts_on,ends_on,currency) values(p->>'name',(p->>'starts_on')::date,(p->>'ends_on')::date,p->>'currency') returning id into t;
 insert into public.trip_members select t,u,'owner',split_part(email,'@',1) from auth.users where id=u;
 if not found then raise exception 'denied'; end if;
 return t;
 end if;
 if op='join' then
 select trip_id into t from public.invites where token=k;
 end if;
 perform 1 from public.trips where id=t for update;
 if op='join' then
 delete from public.invites where trip_id=t and token=k and expires_at>clock_timestamp() returning * into inv;
 if not found or private.my_role(t) is not null then raise exception 'invalid_invite'; end if;
 insert into public.trip_members select t,u,inv.role,split_part(email,'@',1) from auth.users where id=u;
 return t;
 end if;
 r:=private.my_role(t);
 if r is null or r='viewer' then raise exception 'denied'; end if;
 if r<>'owner' and op in ('invite','revoke','role','remove','publish','unpublish','delete') then raise exception 'denied'; end if;
 case op
 when 'delete' then delete from public.trips where id=t;
 when 'update' then
 if exists(select from public.places where trip_id=t and day>(p->>'ends_on')::date-(p->>'starts_on')::date+1) then raise exception 'occupied'; end if;
 update public.trips set name=p->>'name',starts_on=(p->>'starts_on')::date,ends_on=(p->>'ends_on')::date,currency=p->>'currency' where id=t;
 when 'invite' then insert into public.invites(trip_id,role) values(t,p->>'role');
 when 'revoke' then delete from public.invites where trip_id=t and token=k;
 when 'role' then update public.trip_members set role=p->>'role' where trip_id=t and user_id=k and role<>'owner';
 when 'remove' then delete from public.trip_members where trip_id=t and user_id=k and role<>'owner';
 when 'publish' then update public.trips set share_token=gen_random_uuid() where id=t;
 when 'unpublish' then update public.trips set share_token=null where id=t;
 when 'item' then
 if k is not null then
 delete from public.checklist_items where id=k and trip_id=t;
 if not found then raise exception 'conflict'; end if;
 end if;
 insert into public.checklist_items values(coalesce(k,gen_random_uuid()),t,p->>'title',(p->>'assignee')::uuid,(p->>'checked')::boolean);
 when 'delete_item' then delete from public.checklist_items where id=k and trip_id=t;
 when 'expense' then
 if k is not null then
 delete from public.expenses where id=k and trip_id=t;
 if not found then raise exception 'conflict'; end if;
 end if;
 insert into public.expenses values(coalesce(k,gen_random_uuid()),t,(p->>'paid_by')::uuid,(p->>'amount')::numeric,p->>'category',p->>'description') returning id,amount*100 into k,cents;
 insert into public.expense_shares select t,k,(x->>'user_id')::uuid,(x->>'share')::numeric from jsonb_array_elements(p->'shares') x;
 if (select sum(share)*100 from public.expense_shares where expense_id=k) is distinct from cents::numeric then raise exception 'shares'; end if;
 when 'delete_expense' then delete from public.expenses where id=k and trip_id=t;
 when 'place' then
 d:=(p->>'day')::int;
 if d>(select ends_on-starts_on+1 from public.trips where id=t) then raise exception 'occupied'; end if;
 if k is not null then
 delete from public.places where id=k and trip_id=t returning case when day=d then position end into pos;
 if not found then raise exception 'conflict'; end if;
 end if;
 if pos is null then select coalesce(max(position),0)+1 into pos from public.places where trip_id=t and day=d; end if;
 insert into public.places values(coalesce(k,gen_random_uuid()),t,d,pos,p->>'name',(p->>'lat')::float8,(p->>'lng')::float8,p->>'note',(p->>'cost')::numeric,p->>'visit_time');
 when 'delete_place' then delete from public.places where id=k and trip_id=t;
 when 'reorder' then
 d:=(p->>'day')::int;
 select array_agg(id order by position) into a from public.places where trip_id=t and day=d;
 b:=array(select jsonb_array_elements_text(p->'ids')::uuid);
 if a is null or cardinality(a)<>cardinality(b) or not a<@b or
 (jsonb_typeof(p->'expected')='array' and to_jsonb(a)<>p->'expected') then raise exception 'conflict'; end if;
 update public.places set position=array_position(b,id) where trip_id=t and day=d;
 else raise exception 'unknown_operation';
 end case;
 return t;
end $$;
create function public.change_board(op text,t uuid,p jsonb) returns uuid language sql set search_path='' as $$select private.change_board(op,t,p)$$;
create function public.reorder_places(trip_id uuid,day int,ids uuid[],expected uuid[] default null) returns uuid language sql set search_path='' as $$
 select private.change_board('reorder',trip_id,jsonb_build_object('day',day,'ids',ids,'expected',expected))
$$;
revoke execute on function private.plan(uuid) from public,anon,authenticated;

revoke execute on function private.my_role(uuid) from public,anon,authenticated;
grant execute on function private.my_role(uuid) to authenticated;
revoke execute on function private.read_board(uuid) from public,anon,authenticated;
grant execute on function private.read_board(uuid) to authenticated;
revoke execute on function private.published(uuid) from public,anon,authenticated;
grant execute on function private.published(uuid) to authenticated,anon;
revoke execute on function private.change_board(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function private.change_board(text,uuid,jsonb) to authenticated;
revoke execute on function public.change_board(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.change_board(text,uuid,jsonb) to authenticated;
revoke execute on function public.reorder_places(uuid,int,uuid[],uuid[]) from public,anon,authenticated;
grant execute on function public.reorder_places(uuid,int,uuid[],uuid[]) to authenticated;
revoke execute on function public.read_board(uuid) from public,anon,authenticated;
grant execute on function public.read_board(uuid) to authenticated;
revoke execute on function public.public_trip(uuid) from public,anon,authenticated;
grant execute on function public.public_trip(uuid) to authenticated,anon;
revoke execute on function public.trip_balance(uuid) from public,anon,authenticated;
grant execute on function public.trip_balance(uuid) to authenticated;
