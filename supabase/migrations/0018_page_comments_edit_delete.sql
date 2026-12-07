-- 0018_page_comments_edit_delete.sql
-- Restrict UPDATE on public.page_comments to the content column only,
-- and enforce author ownership, page access, and workspace consistency via RLS.

revoke update on table public.page_comments from authenticated;
grant update (content) on table public.page_comments to authenticated;
grant delete on table public.page_comments to authenticated;

drop policy if exists "Authors can edit own page comments" on public.page_comments;
create policy "Authors can edit own page comments"
  on public.page_comments
  for update
  to authenticated
  using (
    author_id = auth.uid()
    and public.can_access_page(public.page_comments.page_id)
    and exists (
      select 1 from public.pages p
      where p.id = public.page_comments.page_id
        and p.workspace_id = public.page_comments.workspace_id
    )
  )
  with check (
    author_id = auth.uid()
    and public.can_access_page(public.page_comments.page_id)
    and exists (
      select 1 from public.pages p
      where p.id = public.page_comments.page_id
        and p.workspace_id = public.page_comments.workspace_id
    )
  );

drop policy if exists "Authors can delete own page comments" on public.page_comments;
create policy "Authors can delete own page comments"
  on public.page_comments
  for delete
  to authenticated
  using (
    author_id = auth.uid()
    and public.can_access_page(public.page_comments.page_id)
    and exists (
      select 1 from public.pages p
      where p.id = public.page_comments.page_id
        and p.workspace_id = public.page_comments.workspace_id
    )
  );
