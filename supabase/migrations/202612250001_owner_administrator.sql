-- Owner-authorised membership for an existing verified identity. No credentials.
-- Fresh local/test environments deliberately do not contain this hosted user.
do $$
declare owner_id constant uuid := '5291bfea-2ea0-4e5c-9981-7909c8315799';
        owner_email constant text := 'cikramawan@gmail.com';
        account_email text;
        verified_at timestamptz;
begin
  select email, email_confirmed_at into account_email, verified_at
    from auth.users where id = owner_id;
  if not found then
    raise notice 'Owner identity absent in this environment; administrator bootstrap skipped.';
    return;
  end if;
  if lower(account_email) is distinct from owner_email or verified_at is null then
    raise exception 'Owner administrator identity must match the approved verified email.';
  end if;
  insert into learning_private.admins(user_id) values(owner_id)
    on conflict(user_id) do nothing;
end $$;
