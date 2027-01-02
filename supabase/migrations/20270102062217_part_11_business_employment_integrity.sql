-- LIFE SIMULATOR MMO 0.0.1
-- PART 11: business employment integrity
-- Align hiring limits with the existing business_employees CHECK constraint.

drop index if exists public.business_employees_one_active_job_per_player;
drop index if exists public.business_activity_history_business_created_idx;
drop index if exists public.property_transactions_user_created_idx;

create or replace function public.hire_business_employee(
    p_username text,
    p_wage_per_10_energy bigint
)
returns public.business_employees
language plpgsql
security definer
set search_path = ''
as $function$
declare
    v_user_id uuid := auth.uid();
    v_employee_user_id uuid;
    v_business public.businesses%rowtype;
    v_employee public.business_employees%rowtype;
    v_username text := pg_catalog.lower(pg_catalog.btrim(pg_catalog.coalesce(p_username, '')));
    v_count integer;
begin
    if v_user_id is null then
        raise exception 'AUTHENTICATION_REQUIRED' using errcode = '28000';
    end if;

    if pg_catalog.char_length(v_username) not between 3 and 20
       or v_username !~ '^[a-z0-9_]{3,20}$' then
        raise exception 'INVALID_USERNAME' using errcode = '22023';
    end if;

    if p_wage_per_10_energy is null
       or p_wage_per_10_energy not between 1 and 30 then
        raise exception 'INVALID_WAGE' using errcode = '22023';
    end if;

    select * into v_business
    from public.businesses
    where owner_user_id = v_user_id
      and is_active = true
    for update;

    if not found then
        raise exception 'BUSINESS_NOT_FOUND' using errcode = 'P0002';
    end if;

    select id into v_employee_user_id
    from public.profiles
    where username = v_username
    limit 1;

    if v_employee_user_id is null then
        raise exception 'PLAYER_NOT_FOUND' using errcode = 'P0002';
    end if;

    if v_employee_user_id = v_user_id then
        raise exception 'CANNOT_HIRE_SELF' using errcode = '22023';
    end if;

    if exists (
        select 1 from public.business_employees
        where user_id = v_employee_user_id
          and status = 'active'
    ) then
        raise exception 'PLAYER_ALREADY_EMPLOYED' using errcode = 'P0001';
    end if;

    if exists (
        select 1 from public.businesses
        where owner_user_id = v_employee_user_id
    ) then
        raise exception 'PLAYER_ALREADY_OWNS_BUSINESS' using errcode = 'P0001';
    end if;

    select count(*) into v_count
    from public.business_employees
    where business_id = v_business.id
      and status = 'active';

    if v_count >= 8 then
        raise exception 'BUSINESS_EMPLOYEE_LIMIT' using errcode = 'P0001';
    end if;

    insert into public.business_employees (
        business_id, user_id, wage_per_10_energy
    )
    values (
        v_business.id, v_employee_user_id, p_wage_per_10_energy
    )
    returning * into v_employee;

    insert into public.business_activity_history (
        business_id, user_id, activity_type, gold_amount, description
    )
    values (
        v_business.id,
        v_user_id,
        'employee_hired',
        p_wage_per_10_energy,
        'Karyawan baru: @' || v_username
    );

    return v_employee;
end;
$function$;

revoke all on function public.hire_business_employee(text, bigint) from public;
grant execute on function public.hire_business_employee(text, bigint) to authenticated;
