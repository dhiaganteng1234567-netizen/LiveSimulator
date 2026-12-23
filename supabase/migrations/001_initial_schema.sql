-- =====================================================
-- LIFE SIMULATOR MMO
-- VERSION 0.0.1
-- PART 1: INITIAL DATABASE SCHEMA
-- =====================================================

begin;

-- =====================================================
-- 1. PROFILES
-- =====================================================

create table public.profiles (
    id uuid primary key
        references auth.users(id)
        on delete cascade,

    username text not null unique,

    display_name text not null,

    avatar_url text,

    role text not null default 'player',

    created_at timestamptz not null
        default now(),

    updated_at timestamptz not null
        default now(),

    constraint profiles_username_format
        check (username ~ '^[a-z0-9_]{3,20}$'),

    constraint profiles_display_name_length
        check (
            char_length(display_name) between 2 and 32
        ),

    constraint profiles_role_valid
        check (role in ('player', 'admin'))
);

create index profiles_username_index
    on public.profiles(username);

-- =====================================================
-- 2. CHARACTERS
-- =====================================================

create table public.characters (
    id uuid primary key
        default gen_random_uuid(),

    user_id uuid not null unique
        references auth.users(id)
        on delete cascade,

    name text not null,

    gender text not null,

    avatar_url text,

    birthplace text not null,

    nationality text not null,

    city text not null,

    biography text not null default '',

    created_at timestamptz not null
        default now(),

    updated_at timestamptz not null
        default now(),

    constraint characters_name_length
        check (char_length(name) between 2 and 40),

    constraint characters_gender_valid
        check (
            gender in (
                'male',
                'female',
                'non_binary',
                'prefer_not_to_say'
            )
        ),

    constraint characters_birthplace_length
        check (
            char_length(birthplace) between 2 and 80
        ),

    constraint characters_nationality_length
        check (
            char_length(nationality) between 2 and 80
        ),

    constraint characters_city_length
        check (
            char_length(city) between 2 and 80
        ),

    constraint characters_biography_length
        check (
            char_length(biography) <= 500
        ),

    constraint characters_user_character_unique
        unique (user_id, id)
);

create index characters_city_index
    on public.characters(city);

-- =====================================================
-- 3. PLAYER STATS
-- =====================================================

create table public.player_stats (
    user_id uuid primary key
        references auth.users(id)
        on delete cascade,

    character_id uuid not null unique,

    level integer not null default 1,

    xp bigint not null default 0,

    reputation integer not null default 0,

    health smallint not null default 100,

    fitness smallint not null default 50,

    created_at timestamptz not null
        default now(),

    updated_at timestamptz not null
        default now(),

    constraint player_stats_level_valid
        check (level >= 1),

    constraint player_stats_xp_valid
        check (xp >= 0),

    constraint player_stats_reputation_valid
        check (reputation >= 0),

    constraint player_stats_health_valid
        check (health between 0 and 100),

    constraint player_stats_fitness_valid
        check (fitness between 0 and 100),

    constraint player_stats_character_owner
        foreign key (user_id, character_id)
        references public.characters(user_id, id)
        on delete cascade
);

create index player_stats_level_index
    on public.player_stats(level desc);

create index player_stats_xp_index
    on public.player_stats(xp desc);

-- =====================================================
-- 4. UPDATED AT FUNCTION
-- =====================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at = pg_catalog.now();

    return new;
end;
$$;

create trigger profiles_updated_at
before update on public.profiles
for each row
execute function public.set_updated_at();

create trigger characters_updated_at
before update on public.characters
for each row
execute function public.set_updated_at();

create trigger player_stats_updated_at
before update on public.player_stats
for each row
execute function public.set_updated_at();

-- =====================================================
-- 5. PROTECT ADMIN ROLE
-- =====================================================

create or replace function public.prevent_role_escalation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if new.role is distinct from old.role then
        raise exception
            'Players cannot modify their own account role'
            using errcode = '42501';
    end if;

    return new;
end;
$$;

create trigger profiles_prevent_role_escalation
before update on public.profiles
for each row
execute function public.prevent_role_escalation();

-- =====================================================
-- 6. AUTOMATIC PROFILE CREATION
-- =====================================================

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_username text;

    v_display_name text;

    v_inserted_rows integer := 0;
begin

    v_username := lower(
        trim(
            coalesce(
                new.raw_user_meta_data ->> 'username',
                ''
            )
        )
    );

    v_display_name := trim(
        coalesce(
            new.raw_user_meta_data ->> 'display_name',
            ''
        )
    );

    if char_length(v_display_name) not between 2 and 32 then
        v_display_name := 'Player';
    end if;

    -- Attempt to use the requested username.

    if v_username ~ '^[a-z0-9_]{3,20}$' then

        insert into public.profiles (
            id,
            username,
            display_name
        )
        values (
            new.id,
            v_username,
            v_display_name
        )
        on conflict (username) do nothing;

        get diagnostics
            v_inserted_rows = row_count;

    end if;

    -- Generate a unique fallback username
    -- when the requested name is invalid or occupied.

    if v_inserted_rows = 0 then

        v_username :=
            'user_' ||
            substr(
                replace(new.id::text, '-', ''),
                1,
                15
            );

        insert into public.profiles (
            id,
            username,
            display_name
        )
        values (
            new.id,
            v_username,
            v_display_name
        );

    end if;

    return new;

end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_auth_user();

-- =====================================================
-- 7. AUTOMATIC INITIAL CHARACTER STATS
-- =====================================================

create or replace function public.handle_new_character()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin

    insert into public.player_stats (
        user_id,
        character_id,
        level,
        xp,
        reputation,
        health,
        fitness
    )
    values (
        new.user_id,
        new.id,
        1,
        0,
        0,
        100,
        50
    )
    on conflict (user_id) do nothing;

    return new;

end;
$$;

create trigger on_character_created
after insert on public.characters
for each row
execute function public.handle_new_character();

-- =====================================================
-- 8. DATABASE HEALTH CHECK
-- =====================================================

create or replace function public.health_check()
returns text
language sql
stable
set search_path = ''
as $$
    select 'ok'::text;
$$;

revoke all on function public.health_check()
from public;

grant execute on function public.health_check()
to anon, authenticated;

-- =====================================================
-- 9. ENABLE ROW LEVEL SECURITY
-- =====================================================

alter table public.profiles
enable row level security;

alter table public.characters
enable row level security;

alter table public.player_stats
enable row level security;

-- =====================================================
-- 10. REMOVE DEFAULT TABLE PERMISSIONS
-- =====================================================

revoke all on table public.profiles
from anon, authenticated;

revoke all on table public.characters
from anon, authenticated;

revoke all on table public.player_stats
from anon, authenticated;

-- =====================================================
-- 11. PROFILE PERMISSIONS
-- =====================================================

grant select on public.profiles
to authenticated;

grant update (
    username,
    display_name,
    avatar_url
)
on public.profiles
to authenticated;

-- Authenticated players can view public profiles.

create policy profiles_read_authenticated
on public.profiles
for select
to authenticated
using (true);

-- Players can modify only their own profile.

create policy profiles_update_own
on public.profiles
for update
to authenticated
using (
    (select auth.uid()) = id
)
with check (
    (select auth.uid()) = id
);

-- =====================================================
-- 12. CHARACTER PERMISSIONS
-- =====================================================

grant select on public.characters
to authenticated;

grant insert (
    user_id,
    name,
    gender,
    avatar_url,
    birthplace,
    nationality,
    city,
    biography
)
on public.characters
to authenticated;

grant update (
    name,
    gender,
    avatar_url,
    birthplace,
    nationality,
    city,
    biography
)
on public.characters
to authenticated;

-- All authenticated players can view
-- other players' public character profiles.

create policy characters_read_authenticated
on public.characters
for select
to authenticated
using (true);

-- A player can create a character
-- only for their authenticated account.

create policy characters_create_own
on public.characters
for insert
to authenticated
with check (
    (select auth.uid()) = user_id
);

-- Players can update only their own character.

create policy characters_update_own
on public.characters
for update
to authenticated
using (
    (select auth.uid()) = user_id
)
with check (
    (select auth.uid()) = user_id
);

-- The unique constraint on user_id
-- prevents a second character per account.

-- =====================================================
-- 13. PLAYER STATS PERMISSIONS
-- =====================================================

grant select on public.player_stats
to authenticated;

create policy player_stats_read_own
on public.player_stats
for select
to authenticated
using (
    (select auth.uid()) = user_id
);

-- IMPORTANT:
-- No direct INSERT permission.
-- No direct UPDATE permission.
-- No direct DELETE permission.
--
-- Initial stats are generated by a trusted trigger.
-- Gameplay modifications will be implemented
-- using validated server-side operations.

-- =====================================================
-- 14. SCHEMA PERMISSIONS
-- =====================================================

grant usage on schema public
to anon, authenticated;

commit;

-- =====================================================
-- END OF INITIAL MIGRATION
-- =====================================================
