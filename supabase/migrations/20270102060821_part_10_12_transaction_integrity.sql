-- LIFE SIMULATOR MMO 0.0.1
-- PART 10-12: transaction integrity and ownership protections

create unique index if not exists business_employees_one_active_job_per_player
on public.business_employees (user_id)
where status = 'active';

create index if not exists business_employees_business_active_idx
on public.business_employees (business_id, hired_at desc)
where status = 'active';

create unique index if not exists player_properties_one_owned_copy
on public.player_properties (user_id, property_id)
where status = 'owned';

create index if not exists economy_transactions_user_created_idx
on public.economy_transactions (user_id, created_at desc);

create index if not exists business_activity_history_business_created_idx
on public.business_activity_history (business_id, created_at desc);

create index if not exists property_transactions_user_created_idx
on public.property_transactions (user_id, created_at desc);

create or replace function public.buy_property(p_property_id uuid)
returns public.player_properties
language plpgsql
security definer
set search_path = ''
as $function$
declare
    v_user_id uuid := auth.uid();
    v_property public.property_catalog%rowtype;
    v_stats public.player_stats%rowtype;
    v_wallet bigint;
    v_owned public.player_properties%rowtype;
begin
    if v_user_id is null then
        raise exception 'AUTHENTICATION_REQUIRED' using errcode = '28000';
    end if;

    if p_property_id is null then
        raise exception 'INVALID_PROPERTY' using errcode = '22023';
    end if;

    select * into v_property
    from public.property_catalog
    where id = p_property_id
      and is_active = true
    for update;

    if not found then
        raise exception 'PROPERTY_NOT_FOUND' using errcode = 'P0002';
    end if;

    select * into v_stats
    from public.player_stats
    where user_id = v_user_id;

    if not found or v_stats.level < v_property.min_level then
        raise exception 'PROPERTY_LEVEL_REQUIREMENT'
            using errcode = 'P0001',
            detail = v_property.min_level::text;
    end if;

    if exists (
        select 1 from public.player_properties
        where user_id = v_user_id
          and property_id = p_property_id
          and status = 'owned'
    ) then
        raise exception 'PROPERTY_ALREADY_OWNED' using errcode = 'P0001';
    end if;

    insert into public.player_resources(user_id)
    values (v_user_id)
    on conflict (user_id) do nothing;

    select gold_coins into v_wallet
    from public.player_resources
    where user_id = v_user_id
    for update;

    if coalesce(v_wallet, 0) < v_property.price then
        raise exception 'INSUFFICIENT_WALLET_BALANCE' using errcode = 'P0001';
    end if;

    update public.player_resources
    set gold_coins = gold_coins - v_property.price
    where user_id = v_user_id;

    insert into public.player_properties (
        user_id, property_id, purchase_price, status
    )
    values (
        v_user_id, p_property_id, v_property.price, 'owned'
    )
    returning * into v_owned;

    insert into public.property_transactions (
        user_id, player_property_id, property_id, transaction_type, amount
    )
    values (
        v_user_id, v_owned.id, p_property_id, 'purchase', v_property.price
    );

    insert into public.economy_transactions (
        user_id, transaction_type, amount, reference_id, description
    )
    values (
        v_user_id, 'property_purchase', v_property.price, v_owned.id,
        'Pembelian properti: ' || v_property.name
    );

    return v_owned;
end;
$function$;

revoke all on function public.buy_property(uuid) from public;
grant execute on function public.buy_property(uuid) to authenticated;
