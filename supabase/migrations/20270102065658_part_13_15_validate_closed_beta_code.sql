-- LIFE SIMULATOR MMO 0.0.1
-- PART 13-15: validate Closed Beta codes without exposing the stored code.

create or replace function public.validate_closed_beta_code(p_code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
    select not coalesce(s.closed_beta, true)
        or coalesce(p_code, '') = s.closed_beta_code
    from public.game_settings s
    where s.id = 1;
$function$;

revoke all on function public.validate_closed_beta_code(text) from public;
grant execute on function public.validate_closed_beta_code(text) to anon, authenticated;
