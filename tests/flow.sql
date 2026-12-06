begin;
do $$
declare
 d uuid:=gen_random_uuid(); p uuid:=gen_random_uuid(); a uuid:=gen_random_uuid();
 x jsonb; gid text; nid text; item jsonb:='{"cat":"Pulls","size":"L","qty":2}';
begin
 assert not has_function_privilege('anon','public.sharecare(text,jsonb)','EXECUTE');
 assert has_function_privilege('authenticated','public.sharecare(text,jsonb)','EXECUTE');
 assert not has_schema_privilege('authenticated','sc','USAGE');
 insert into auth.users values (d,'d',now(),'{"role":"a"}'),(a,'a',now(),'{}'),(p,'p',now(),'{"role":"p"}');
 perform set_config('sc.who',d::text,true);
 x:=public.sharecare('gift',item);
 assert x->'users'->(d::text)->>'role'='d';
 gid:=x->'gifts'->0->>'id';
 perform set_config('sc.who',p::text,true);
 perform public.sharecare('profile','{"name":"Centre","contact":"ville"}');
 begin
  perform public.sharecare('need',item);
  assert false;
 exception when raise_exception then null;
 end;
 perform set_config('sc.who',a::text,true);
 perform public.sharecare('read','{}');
 update sc.members set role='a' where id=a;
 perform public.sharecare('allow',jsonb_build_object('id',p,'ok',true,'verified','Centre','contact','ville'));
 perform set_config('sc.who',p::text,true);
 x:=public.sharecare('need',item);
 nid:=x->'needs'->0->>'id';
 assert jsonb_array_length(x->'gifts')=0;
 perform set_config('sc.who',a::text,true);
 for j in 1..3 loop
  perform public.sharecare('step',jsonb_build_object('id',gid,'prev',j-1,'rev',j-1,'s',j,'good',1,'need',nid));
 end loop;
 begin
  perform public.sharecare('step',jsonb_build_object('id',gid,'prev',3,'rev',1,'s',2));
  assert false;
 exception when no_data_found then null;
 end;
 perform set_config('sc.who',p::text,true);
 x:=public.sharecare('step',jsonb_build_object('id',gid,'prev',3,'rev',3,'s',4));
 assert x->'needs'->0->>'received'='1';
 assert not ((x->'gifts'->0) ? 'owner');
 perform set_config('sc.who',d::text,true);
 x:=public.sharecare('read','{}');
 assert x->'gifts'->0->>'s'='4' and x->>'total'='2';
 assert not ((x->'users') ? p::text);
 assert (x->'gifts'->0->'dates') ? '4';
end $$;
rollback;
