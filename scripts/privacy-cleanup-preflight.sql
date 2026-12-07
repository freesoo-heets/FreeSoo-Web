-- FreeSoo privacy preflight (READ ONLY)
-- Never prints email addresses, phone numbers, user IDs, access tokens or file paths.
-- Does NOT create a backup and does NOT delete records.
-- Run using a trusted database administrator connection, never in a browser.

select now() as examined_at,
  (select count(*) from auth.users) as auth_accounts,
  (select count(*) from public.site_admins) as designated_admin_accounts,
  (select count(*) from auth.users u left join public.site_admins a on a.user_id=u.id where a.user_id is null) as nonadmin_auth_accounts,
  (select count(*) from public.member_profiles p left join public.site_admins a on a.user_id=p.user_id where a.user_id is null) as nonadmin_profiles,
  (select count(*) from public.member_favorites) as old_favorites,
  (select count(*) from public.account_deletion_requests) as deletion_requests,
  (select count(*) from storage.objects) as stored_media,
  (select count(*) from storage.objects o left join public.site_admins a on a.user_id::text=o.owner_id where a.user_id is null) as nonadmin_or_unmatched_media;

select
  has_table_privilege('anon','public.member_profiles','SELECT') as anon_member_profiles_read,
  has_table_privilege('anon','public.member_profiles','INSERT') as anon_member_profiles_insert,
  has_table_privilege('authenticated','public.member_profiles','INSERT') as signed_in_profile_insert,
  has_function_privilege('authenticated','public.update_own_member_profile(text,text)','EXECUTE') as member_profile_rpc_executable,
  exists(select 1 from pg_trigger where tgrelid='auth.users'::regclass and tgname='on_auth_user_create_profile' and not tgisinternal) as legacy_profile_creation_trigger;

-- Safety guard: failure means no irreversible operations may be considered.
do $guard$
begin
  if (select count(*) from public.site_admins)=0 then
    raise exception 'No designated admin found; abort any cleanup';
  end if;
  if exists(
    select 1 from public.site_admins a left join auth.users u on u.id=a.user_id
    where u.id is null
  ) then raise exception 'An admin allowlist record has no authentication account; abort';
  end if;
end $guard$;
