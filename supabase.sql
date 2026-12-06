-- Run once, on a new Supabase project.
begin;
create schema sc;
revoke all on schema sc from public, anon, authenticated;
create table sc.members(id uuid primary key references auth.users, name text not null check(length(trim(name)) between 1 and 100), contact text check(length(contact)<=100), role text not null check(role in ('a','p','d')), ok boolean not null default false);
create table sc.needs(id text primary key default gen_random_uuid()::text, seq bigint generated always as identity, owner uuid not null references sc.members, cat text not null, size text not null, qty int not null check(qty between 1 and 1000), closed boolean not null default false);
create table sc.gifts(id text primary key default ('SC-'||upper(left(replace(gen_random_uuid()::text,'-',''),12))),seq bigint generated always as identity, owner uuid not null references sc.members,cat text not null,size text not null,qty int not null check(qty between 1 and 1000),good int not null default 0 check(good between 0 and qty),s int not null default 0,need text references sc.needs,rev int not null default 0, dates jsonb not null default jsonb_build_object('0',current_date),date date default current_date);
create table sc.point(info text not null check(length(info)<=1500));
insert into sc.point values ('');
alter table sc.members enable row level security;
alter table sc.needs enable row level security;
alter table sc.gifts enable row level security;
alter table sc.point enable row level security;
create index on sc.gifts(need);
create view sc.requests as
select n.*,m.ok as enabled,m.name as org,
 n.qty-coalesce((select sum(g.good) from sc.gifts g where g.need=n.id),0) as "left",
 coalesce((select sum(g.good) from sc.gifts g where g.need=n.id and g.s=4),0) as received
from sc.needs n join sc.members m on m.id=n.owner;
create function public.sharecare(op text,v jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 who uuid:=auth.uid();
 actor sc.members;
 lot sc.gifts;
 ref text:=v->>'id';
 dest int:=(v->>'s')::int;
 amount int:=(v->>'good')::int;
 kind text:=v->>'cat';
 sz text:=v->>'size';
begin
 if who is null or not exists(select 1 from auth.users where id=who and email_confirmed_at is not null) then raise exception 'Connexion requise'; end if;
 -- Serialize changes and capacity checks for this small campaign.
 perform pg_advisory_xact_lock(204302);
 insert into sc.members(id,name,role)
 select who,coalesce(nullif(left(trim(raw_user_meta_data->>'name'),100),''),'Membre'),
 case when raw_user_meta_data->>'role'='p' then 'p' else 'd' end
 from auth.users where id=who on conflict do nothing;
 select * into strict actor from sc.members where id=who;
 if op in ('gift','need') then
  if kind not in ('Manteaux','Pulls','Pantalons','T-shirts','Robes','Vestes','Vêtements de sport','Autres vêtements') or length(trim(sz)) not between 1 and 30 then raise exception 'Vêtement invalide'; end if;
  if op='gift' and actor.role='d' then
   insert into sc.gifts(owner,cat,size,qty) values(who,kind,sz,(v->>'qty')::int);
  elsif op='need' and actor.role='p' and actor.ok then
   insert into sc.needs(owner,cat,size,qty) values(who,kind,sz,(v->>'qty')::int);
  else raise exception 'Accès refusé'; end if;
 elsif op='step' then
  select * into strict lot from sc.gifts where id=ref and s=(v->>'prev')::int and rev=(v->>'rev')::int;
  if lot.s=0 and dest=5 and (lot.owner=who or actor.role='a') then
   update sc.gifts set s=5 where id=ref;
  elsif actor.role='a' and lot.s=0 and dest=1 then
   update sc.gifts set s=1 where id=ref;
  elsif actor.role='a' and lot.s=1 and ((dest=2 and amount>0) or (dest=6 and amount=0)) then
   update sc.gifts set good=amount,s=dest where id=ref;
  elsif actor.role='a' and lot.s=2 and dest=3 and exists(select 1 from sc.requests n where n.id=v->>'need' and n.enabled and not n.closed and n.cat=lot.cat and n.size=lot.size and n."left">=lot.good) then
   update sc.gifts set s=3,need=v->>'need' where id=ref;
  elsif actor.role='a' and lot.s=3 and dest=2 then
   update sc.gifts set s=2,need=null where id=ref;
  elsif actor.role='p' and actor.ok and lot.s=3 and dest=4 and exists(select 1 from sc.needs where id=lot.need and owner=who) then
   update sc.gifts set s=4 where id=ref;
  else raise exception 'Opération refusée. Actualisez les données.'; end if;
  update sc.gifts set rev=rev+1,dates=case when lot.s=3 and dest=2 then dates-'3'
   else dates||jsonb_build_object(dest::text,current_date) end where id=ref;
 elsif op='profile' then
  update sc.members set name=trim(v->>'name'),contact=v->>'contact',
  ok=case when role='p' and (name<>trim(v->>'name') or contact is distinct from (v->>'contact')) then false else ok end where id=who;
 elsif op='info' and actor.role='a' then update sc.point set info=v->>'info' where true;
 elsif op='allow' and actor.role='a' then
  if (v->>'ok')::boolean and coalesce(trim(v->>'contact'),'')='' then raise exception 'Demandez à cet organisme de compléter son contact.'; end if;
  update sc.members set ok=(v->>'ok')::boolean where id=ref::uuid and role='p' and name=v->>'verified' and contact is not distinct from (v->>'contact');
  if not found then raise exception 'Actualisez le profil'; end if;
 elsif op='close' then
  update sc.needs set closed=(v->>'closed')::boolean where id=ref and (actor.role='a' or (owner=who and actor.ok));
  if not found then raise exception 'Accès refusé'; end if;
 elsif op is distinct from 'read' then raise exception 'Accès refusé';
 end if;
 return jsonb_build_object('uid',who,'info',(select info from sc.point),
 'users',(select jsonb_object_agg(m.id,to_jsonb(m)||jsonb_build_object('email',u.email)) from sc.members m join auth.users u on u.id=m.id where actor.role='a' or m.id=who),
 'total',(select coalesce(sum(qty),0) from sc.gifts where s in (1,2,3,4,6)),
 'gifts',(select coalesce(jsonb_agg(case when actor.role='p' then to_jsonb(g)-'owner' else to_jsonb(g) end order by g.seq desc),'[]'::jsonb) from sc.gifts g where actor.role='a' or g.owner=who or (actor.role='p' and exists(select 1 from sc.needs n where n.id=g.need and n.owner=who))),
 'needs',(select coalesce(jsonb_agg(case when actor.role='d' then to_jsonb(n)-'owner' else to_jsonb(n) end order by n.seq desc),'[]'::jsonb) from sc.requests n where actor.role='a' or n.owner=who or (actor.role='d' and ((n.enabled and not n.closed and n."left">0) or exists(select 1 from sc.gifts g where g.need=n.id and g.owner=who)))));
end $$;
revoke all on function public.sharecare(text,jsonb) from public,anon;
grant execute on function public.sharecare(text,jsonb) to authenticated;
commit;
