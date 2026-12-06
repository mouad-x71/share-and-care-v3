-- PostgreSQL isolé uniquement. Ne jamais lancer dans Supabase.
create role anon;
create role authenticated;
create schema auth;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql as $$select current_setting('sc.who')::uuid$$;
