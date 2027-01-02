-- LIFE SIMULATOR MMO 0.0.1
-- PART 13-15: Closed Beta gate, starting wallet and live UI support.

create table if not exists public.game_settings (
    id smallint primary key default 1 check (id = 1),
    closed_beta boolean not null default true,
    closed_beta_code text not null default 'LIVESIMULATORCLOSEDBETA',
    updated_at timestamptz not null default now()
);

insert into public.game_settings (id, closed_beta, closed_beta_code)
values (1, true, 'LIVESIMULATORCLOSEDBETA')
on conflict (id) do update
set closed_beta = true,
    closed_beta_code = excluded.closed_beta_code;

alter table public.game_settings enable row level security;
revoke all on public.game_settings from anon, authenticated;

create or replace function public.get_registration_mode()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
    select coalesce((select closed_beta from public.game_settings where id = 1), true);
$function$;

revoke all on function public.get_registration_mode() from public;
grant execute on function public.get_registration_mode() to anon, authenticated;

create or replace function public.enforce_closed_beta_signup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
    v_closed_beta boolean;
    v_expected_code text;
    v_submitted_code text;
begin
    select closed_beta, closed_beta_code
      into v_closed_beta, v_expected_code
    from public.game_settings
    where id = 1;

    if coalesce(v_closed_beta, true) then
        v_submitted_code := coalesce(new.raw_user_meta_data ->> 'closed_beta_code', '');
        if v_submitted_code = '' or v_submitted_code <> v_expected_code then
            raise exception 'CLOSED_BETA_CODE_REQUIRED' using errcode = '42501';
        end if;
    end if;

    if new.raw_user_meta_data is not null then
        new.raw_user_meta_data := new.raw_user_meta_data - 'closed_beta_code';
    end if;

    return new;
end;
$function$;

drop trigger if exists enforce_closed_beta_signup on auth.users;
create trigger enforce_closed_beta_signup
before insert on auth.users
for each row execute function public.enforce_closed_beta_signup();

create or replace function public.set_game_beta_mode(p_closed_beta boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
    v_user_id uuid := auth.uid();
begin
    if v_user_id is null then
        raise exception 'AUTHENTICATION_REQUIRED' using errcode = '28000';
    end if;

    if not exists (
        select 1 from public.profiles
        where id = v_user_id and role = 'admin'
    ) then
        raise exception 'ADMIN_REQUIRED' using errcode = '42501';
    end if;

    update public.game_settings
    set closed_beta = coalesce(p_closed_beta, true),
        updated_at = now()
    where id = 1;

    return coalesce(p_closed_beta, true);
end;
$function$;

revoke all on function public.set_game_beta_mode(boolean) from public;
grant execute on function public.set_game_beta_mode(boolean) to authenticated;

create or replace function public.handle_new_player_resources()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
    insert into public.player_resources (user_id, energy, gold_coins)
    values (new.id, 100, 100)
    on conflict (user_id) do nothing;

    return new;
end;
$function$;

revoke all on function public.enforce_closed_beta_signup() from public, anon, authenticated;
revoke all on function public.handle_new_player_resources() from public, anon, authenticated;
