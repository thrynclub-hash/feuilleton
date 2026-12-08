-- Feuilleton — 4/4: Storage. Bucket privado 'media' com pastas por usuário: {user_id}/{project_id}/...
-- Upload só pelo worker (service_role). O usuário lê os próprios arquivos (o app entrega links assinados).

insert into storage.buckets (id, name, public, allowed_mime_types)
values ('media', 'media', false,
        array['image/png', 'image/jpeg', 'image/webp', 'video/mp4', 'audio/wav', 'audio/mpeg', 'text/plain', 'application/x-subrip', 'application/json'])
on conflict (id) do update set public = false, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists media_owner_read on storage.objects;
create policy media_owner_read on storage.objects for select to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists media_admin_read on storage.objects;
create policy media_admin_read on storage.objects for select to authenticated
  using (bucket_id = 'media' and public.is_admin((select auth.uid())));
-- Sem políticas de insert/update/delete para authenticated: só o service_role (worker/servidor) grava.
