-- 0019_page_versioning_rpcs.sql
-- Atomic SECURITY INVOKER RPCs for page saving with version snapshots and reversible restoration.
-- Existing RLS policies on public.pages and public.page_versions remain enforced.

create or replace function public.save_page_with_versioning(
  p_workspace_id uuid,
  p_page_id uuid,
  p_title text,
  p_content text
)
returns timestamptz
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_current record;
  v_clean_title text;
  v_now timestamptz := now();
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if not public.can_edit_page(p_page_id) then
    raise exception 'Not authorized to edit this page';
  end if;

  select id, workspace_id, title, content, updated_at
  into v_current
  from public.pages
  where id = p_page_id and workspace_id = p_workspace_id
  for update;

  if not found then
    raise exception 'Page not found in workspace';
  end if;

  v_clean_title := coalesce(nullif(trim(p_title), ''), 'Untitled Page');

  -- Skip version snapshot and update if content & title are unchanged
  if v_current.title = v_clean_title and v_current.content = coalesce(p_content, '') then
    return v_current.updated_at;
  end if;

  -- Snapshot previous state
  insert into public.page_versions (page_id, workspace_id, title, content, saved_by)
  values (p_page_id, p_workspace_id, v_current.title, v_current.content, auth.uid());

  -- Update page
  update public.pages
  set title = v_clean_title,
      content = coalesce(p_content, ''),
      updated_by = auth.uid(),
      updated_at = v_now
  where id = p_page_id and workspace_id = p_workspace_id;

  return v_now;
end;
$$;

create or replace function public.restore_page_version(
  p_workspace_id uuid,
  p_page_id uuid,
  p_version_id uuid
)
returns table (title text, content text, updated_at timestamptz)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_current record;
  v_target record;
  v_now timestamptz := now();
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if not public.can_edit_page(p_page_id) then
    raise exception 'Not authorized to restore this page';
  end if;

  select p.id, p.workspace_id, p.title, p.content
  into v_current
  from public.pages p
  where p.id = p_page_id and p.workspace_id = p_workspace_id
  for update;

  if not found then
    raise exception 'Page not found in workspace';
  end if;

  select pv.id, pv.title, pv.content
  into v_target
  from public.page_versions pv
  where pv.id = p_version_id
    and pv.page_id = p_page_id
    and pv.workspace_id = p_workspace_id;

  if not found then
    raise exception 'Version not found for this page and workspace';
  end if;

  -- Snapshot current state before restoring so restore is reversible
  insert into public.page_versions (page_id, workspace_id, title, content, saved_by)
  values (p_page_id, p_workspace_id, v_current.title, v_current.content, auth.uid());

  update public.pages
  set title = v_target.title,
      content = v_target.content,
      updated_by = auth.uid(),
      updated_at = v_now
  where id = p_page_id and workspace_id = p_workspace_id;

  return query select v_target.title, v_target.content, v_now;
end;
$$;

grant execute on function public.save_page_with_versioning(uuid, uuid, text, text) to authenticated;
grant execute on function public.restore_page_version(uuid, uuid, uuid) to authenticated;
