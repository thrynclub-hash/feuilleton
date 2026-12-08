-- Feuilleton — 5/5: o cliente agora pode subir prints do produto/personagem.
-- Só a pasta {user_id}/refs/... é gravável pelo próprio usuário; o resto do bucket segue fechado.
-- Leitura já está coberta por media_owner_read (20261207000400_storage.sql).

drop policy if exists media_owner_refs_insert on storage.objects;
create policy media_owner_refs_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (storage.foldername(name))[2] = 'refs'
  );

drop policy if exists media_owner_refs_delete on storage.objects;
create policy media_owner_refs_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (storage.foldername(name))[2] = 'refs'
  );
