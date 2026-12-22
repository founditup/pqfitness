-- Explicit deny policy documents that platform roles are never a client table.
create policy platform_admins_no_client_access on private.platform_admins
for all to authenticated using(false) with check(false);
