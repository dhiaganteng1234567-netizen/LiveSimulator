-- LIFE SIMULATOR MMO 0.0.1
-- PART 13-15: restrict direct execution of internal auth trigger functions.
revoke all on function public.enforce_closed_beta_signup() from public, anon, authenticated;
revoke all on function public.handle_new_player_resources() from public, anon, authenticated;
