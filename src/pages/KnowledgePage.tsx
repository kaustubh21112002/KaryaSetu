import { useCallback, useEffect, useRef, useState } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import LinkExtension from '@tiptap/extension-link'
import {
  AlertCircle,
  Bold,
  BookOpen,
  ChevronDown,
  ChevronRight,
  FilePlus,
  Heading1,
  Heading2,
  Heading3,
  History,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Quote,
  Redo2,
  Search,
  Send,
  Trash2,
  Undo2,
  X,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/auth/AuthContext'
import { useWorkspace } from '@/features/workspaces/WorkspaceContext'
import {
  createPageComment,
  createWorkspacePage,
  deletePageComment,
  deleteWorkspacePage,
  fetchPageComments,
  fetchPageVersions,
  fetchWorkspacePages,
  restorePageVersion,
  savePageWithVersioning,
  updatePageComment,
  type KnowledgePageRecord,
  type PageCommentRecord,
  type PageVersionRecord,
} from '@/features/knowledge/knowledgeService'
import { DEMO_DOCS } from '@/data/mockData'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/shared/EmptyState'
import { StarterKitEmptyState } from '@/features/onboarding/StarterKitEmptyState'
import { useStarterKitAction } from '@/features/onboarding/useStarterKitAction'
import { cn } from '@/lib/utils'

type SaveState = 'Saved' | 'Unsaved' | 'Saving...' | 'Save failed'

export function KnowledgePage() {
  const { user, isConfigured } = useAuth()
  const { activeWorkspace, members } = useWorkspace()

  const [pages, setPages] = useState<KnowledgePageRecord[]>([])

  const reloadPages = useCallback(async () => {
    if (!isConfigured || !supabase || !user || !activeWorkspace) return
    const { data, error: fetchErr } = await fetchWorkspacePages(supabase, activeWorkspace.id)
    if (!fetchErr) {
      setPages(data)
      setSelectedId((prev) =>
        prev && data.some((p) => p.id === prev) ? prev : data[0]?.id ?? ''
      )
    }
  }, [isConfigured, user, activeWorkspace])

  const { run: runStarterKit, applying: applyingStarterKit, error: starterKitError } =
    useStarterKitAction(reloadPages)
  const [selectedId, setSelectedId] = useState<string>('')
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({})
  const [sidebarOpen, setSidebarOpen] = useState(true)

  const [title, setTitle] = useState('')
  const [saveState, setSaveState] = useState<SaveState>('Saved')
  const [saveError, setSaveError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<KnowledgePageRecord | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Comments state
  const [commentsOpen, setCommentsOpen] = useState(false)
  const [comments, setComments] = useState<PageCommentRecord[]>([])
  const [loadingComments, setLoadingComments] = useState(false)
  const [commentsError, setCommentsError] = useState<string | null>(null)
  const [commentDraft, setCommentDraft] = useState('')
  const [postingComment, setPostingComment] = useState(false)
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null)
  const [editCommentDraft, setEditCommentDraft] = useState('')
  const [deleteCommentTarget, setDeleteCommentTarget] = useState<PageCommentRecord | null>(null)

  // Version History state
  const [historyOpen, setHistoryOpen] = useState(false)
  const [versions, setVersions] = useState<PageVersionRecord[]>([])
  const [loadingVersions, setLoadingVersions] = useState(false)
  const [versionsError, setVersionsError] = useState<string | null>(null)
  const [previewVersion, setPreviewVersion] = useState<PageVersionRecord | null>(null)
  const [restoreConfirmVersion, setRestoreConfirmVersion] = useState<PageVersionRecord | null>(null)
  const [restoring, setRestoring] = useState(false)

  const saveSeqRef = useRef(0)
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isHydratingRef = useRef(false)

  const activeDoc = pages.find((d) => d.id === selectedId) ?? null

  const editor = useEditor({
    extensions: [StarterKit, LinkExtension.configure({ openOnClick: false })],
    content: '',
    editorProps: {
      attributes: {
        class:
          'prose prose-sm prose-slate max-w-none min-h-[340px] focus:outline-none px-1 py-2 text-slate-800',
      },
    },
    onUpdate: () => {
      if (isHydratingRef.current) return
      setSaveState('Unsaved')
    },
  })

  // Load workspace pages
  useEffect(() => {
    let cancelled = false

    async function load() {
      if (!isConfigured || !supabase) {
        if (!cancelled) {
          const demo: KnowledgePageRecord[] = DEMO_DOCS.map((d) => ({
            id: d.id,
            workspaceId: 'demo',
            parentId: null,
            collection: d.category,
            title: d.title,
            content: `<p>${d.content.replace(/\n/g, '<br/>')}</p>`,
            updatedAt: d.updatedAt,
            createdBy: 'usr-1',
          }))
          setPages(demo)
          setSelectedId(demo[0]?.id ?? '')
          setError(null)
          setLoading(false)
        }
        return
      }

      if (!user || !activeWorkspace) {
        if (!cancelled) {
          setPages([])
          setSelectedId('')
          setLoading(false)
        }
        return
      }

      setLoading(true)
      setError(null)
      const { data, error: fetchErr } = await fetchWorkspacePages(supabase, activeWorkspace.id)
      if (cancelled) return

      if (fetchErr) {
        setPages([])
        setSelectedId('')
        setError(fetchErr)
      } else {
        setPages(data)
        setSelectedId((prev) =>
          prev && data.some((p) => p.id === prev) ? prev : data[0]?.id ?? ''
        )
      }
      setLoading(false)
    }

    load()
    return () => {
      cancelled = true
    }
  }, [activeWorkspace?.id, user?.id, isConfigured])

  // Sync editor when activeDoc changes
  useEffect(() => {
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current)
    if (!activeDoc || !editor) return
    isHydratingRef.current = true
    setTitle(activeDoc.title)
    editor.commands.setContent(activeDoc.content || '<p></p>')
    setSaveState('Saved')
    setSaveError(null)
    isHydratingRef.current = false
  }, [activeDoc?.id, editor])

  // Load comments when active page changes (clear stale comments immediately)
  useEffect(() => {
    let cancelled = false
    setComments([])
    setCommentsError(null)
    setEditingCommentId(null)
    setDeleteCommentTarget(null)
    setVersions([])
    setVersionsError(null)
    setPreviewVersion(null)
    setRestoreConfirmVersion(null)

    async function loadComments() {
      if (!activeDoc || !supabase || !isConfigured || !activeWorkspace) return
      setLoadingComments(true)
      const { data, error: cErr } = await fetchPageComments(
        supabase,
        activeWorkspace.id,
        activeDoc.id
      )
      if (cancelled) return
      if (cErr) {
        setCommentsError(cErr)
        setComments([])
      } else {
        setComments(data)
      }
      setLoadingComments(false)

      setLoadingVersions(true)
      const { data: vData, error: vErr } = await fetchPageVersions(
        supabase,
        activeWorkspace.id,
        activeDoc.id
      )
      if (cancelled) return
      if (vErr) {
        setVersionsError(vErr)
        setVersions([])
      } else {
        setVersions(vData)
      }
      setLoadingVersions(false)
    }

    loadComments()
    return () => {
      cancelled = true
    }
  }, [activeDoc?.id, activeWorkspace?.id, isConfigured])

  const persistActivePage = async (nextTitle: string, nextContent: string) => {
    if (!activeDoc) return
    if (!supabase || !isConfigured || !activeWorkspace || !user) {
      setPages((prev) =>
        prev.map((p) => (p.id === activeDoc.id ? { ...p, title: nextTitle, content: nextContent } : p))
      )
      setSaveState('Saved')
      return
    }

    const seq = ++saveSeqRef.current
    setSaveState('Saving...')
    setSaveError(null)

    const { updatedAt, error: updErr } = await savePageWithVersioning(supabase, {
      workspaceId: activeWorkspace.id,
      pageId: activeDoc.id,
      title: nextTitle,
      content: nextContent,
    })

    // Ignore stale save responses
    if (seq !== saveSeqRef.current) return

    if (updErr) {
      setSaveState('Save failed')
      setSaveError(updErr)
      return
    }

    setPages((prev) =>
      prev.map((p) =>
        p.id === activeDoc.id
          ? { ...p, title: nextTitle.trim() || 'Untitled Page', content: nextContent, updatedAt: updatedAt ?? p.updatedAt }
          : p
      )
    )
    setSaveState('Saved')
    const { data: vData } = await fetchPageVersions(supabase, activeWorkspace.id, activeDoc.id)
    if (vData) setVersions(vData)
  }

  const handleConfirmRestore = async () => {
    if (restoring || !restoreConfirmVersion || !activeDoc || !supabase || !activeWorkspace) return
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current)
    saveSeqRef.current += 1
    setRestoring(true)
    setVersionsError(null)

    const { data, error: resErr } = await restorePageVersion(supabase, {
      workspaceId: activeWorkspace.id,
      pageId: activeDoc.id,
      versionId: restoreConfirmVersion.id,
    })
    setRestoring(false)

    if (resErr || !data) {
      setVersionsError(resErr ?? 'Failed to restore version.')
      setRestoreConfirmVersion(null)
      return
    }

    isHydratingRef.current = true
    setTitle(data.title)
    editor?.commands.setContent(data.content || '<p></p>')
    isHydratingRef.current = false
    setSaveState('Saved')
    setPages((prev) =>
      prev.map((p) =>
        p.id === activeDoc.id
          ? { ...p, title: data.title, content: data.content, updatedAt: data.updatedAt }
          : p
      )
    )
    setRestoreConfirmVersion(null)
    setPreviewVersion(null)

    const { data: vData } = await fetchPageVersions(supabase, activeWorkspace.id, activeDoc.id)
    if (vData) setVersions(vData)
  }

  // Debounced autosave (1000ms after inactivity)
  useEffect(() => {
    if (saveState !== 'Unsaved' || !activeDoc || !editor) return
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current)

    autosaveTimerRef.current = setTimeout(() => {
      persistActivePage(title, editor.getHTML())
    }, 1000)

    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current)
    }
  }, [title, saveState, activeDoc?.id])

  const handleCreatePage = async (parentId: string | null = null) => {
    if (creating) return
    setError(null)

    if (!supabase || !isConfigured || !activeWorkspace || !user) {
      setError('Connect Supabase and sign in to create persisted pages.')
      return
    }

    setCreating(true)
    const { data, error: createErr } = await createWorkspacePage(supabase, {
      workspaceId: activeWorkspace.id,
      userId: user.id,
      parentId,
      title: parentId ? 'Untitled Subpage' : 'Untitled Page',
    })
    setCreating(false)

    if (createErr) {
      setError(createErr)
      return
    }
    if (data) {
      setPages((prev) => [...prev, data])
      if (parentId) {
        setExpandedIds((prev) => ({ ...prev, [parentId]: true }))
      }
      setSelectedId(data.id)
    }
  }

  const handleConfirmDelete = async () => {
    if (deleting || !deleteTarget || !supabase || !isConfigured || !activeWorkspace) return
    setDeleting(true)
    const { error: delErr } = await deleteWorkspacePage(supabase, {
      workspaceId: activeWorkspace.id,
      pageId: deleteTarget.id,
    })
    setDeleting(false)

    if (delErr) {
      setError(delErr)
      setDeleteTarget(null)
      return
    }

    // Database ON DELETE SET NULL promotes children to top-level
    const nextPages = pages
      .filter((p) => p.id !== deleteTarget.id)
      .map((p) => (p.parentId === deleteTarget.id ? { ...p, parentId: null } : p))

    setPages(nextPages)
    if (selectedId === deleteTarget.id) {
      setSelectedId(nextPages[0]?.id ?? '')
    }
    setDeleteTarget(null)
  }

  const q = searchQuery.trim().toLowerCase()
  const filteredPages = q
    ? pages.filter((p) => p.title.toLowerCase().includes(q))
    : pages

  const renderTree = (parentId: string | null, depth = 0) => {
    const children = filteredPages.filter((p) => (q ? true : p.parentId === parentId))
    if (q && depth > 0) return null

    return children.map((page) => {
      const hasChildren = !q && pages.some((p) => p.parentId === page.id)
      const isExpanded = Boolean(expandedIds[page.id])

      return (
        <div key={page.id}>
          <div
            className={cn(
              'group flex items-center justify-between rounded-lg px-2 py-1.5 text-sm transition-colors',
              page.id === activeDoc?.id
                ? 'bg-teal-50 font-medium text-teal-900'
                : 'text-slate-700 hover:bg-slate-100'
            )}
            style={{ paddingLeft: `${8 + depth * 14}px` }}
          >
            <div className="flex items-center gap-1 min-w-0 flex-1">
              {hasChildren ? (
                <button
                  type="button"
                  onClick={() =>
                    setExpandedIds((prev) => ({ ...prev, [page.id]: !prev[page.id] }))
                  }
                  className="rounded p-0.5 text-slate-400 hover:text-slate-700"
                  aria-label={isExpanded ? `Collapse ${page.title}` : `Expand ${page.title}`}
                >
                  {isExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                </button>
              ) : (
                <span className="w-4 shrink-0" />
              )}
              <button
                type="button"
                onClick={() => setSelectedId(page.id)}
                className="truncate text-left flex-1"
              >
                {page.title}
              </button>
            </div>
            {isConfigured && (
              <button
                type="button"
                onClick={() => handleCreatePage(page.id)}
                className="rounded p-0.5 text-slate-400 opacity-0 hover:bg-slate-200/70 hover:text-slate-700 group-hover:opacity-100"
                aria-label={`Add subpage to ${page.title}`}
                title="Add subpage"
              >
                <FilePlus className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          {hasChildren && isExpanded && renderTree(page.id, depth + 1)}
        </div>
      )
    })
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-7.5rem)] max-w-6xl overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-xs">
      {/* Left Document Navigation */}
      {sidebarOpen && (
        <aside className="w-64 shrink-0 border-r border-slate-200/80 bg-slate-50/60 p-3 flex flex-col">
          <div className="flex items-center justify-between pb-2">
            <span className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
              Knowledge
            </span>
            <Button
              size="sm"
              variant="ghost"
              disabled={creating}
              onClick={() => handleCreatePage(null)}
              className="h-7 px-2 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              New Page
            </Button>
          </div>

          <div className="relative mb-3">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search pages..."
              className="h-8 pl-8 text-xs"
            />
          </div>

          <div className="flex-1 space-y-0.5 overflow-y-auto">
            {loading ? (
              <div className="flex items-center gap-2 px-2 py-4 text-xs text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-600" />
                Loading pages...
              </div>
            ) : filteredPages.length === 0 ? (
              <p className="px-2 py-4 text-xs text-slate-400">No pages found.</p>
            ) : (
              renderTree(null)
            )}
          </div>
        </aside>
      )}

      {/* Main Editing Canvas */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {error && (
          <div className="mx-5 mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="flex flex-1 items-center justify-center text-sm text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-teal-600" />
            Loading documents...
          </div>
        ) : !activeDoc ? (
          <div className="flex flex-1 items-center justify-center p-6">
            {pages.length === 0 && activeWorkspace && isConfigured ? (
              <StarterKitEmptyState
                onApply={runStarterKit}
                applying={applyingStarterKit}
                error={starterKitError}
              />
            ) : (
              <EmptyState
                icon={BookOpen}
                title="No pages yet"
                description="Create your first knowledge page to document processes and playbooks."
                actionLabel="New Page"
                onAction={() => handleCreatePage(null)}
              />
            )}
          </div>
        ) : (
          <>
            {/* Formatting Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSidebarOpen((p) => !p)}
                  className="mr-1 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                  aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
                >
                  {sidebarOpen ? (
                    <PanelLeftClose className="h-4 w-4" />
                  ) : (
                    <PanelLeftOpen className="h-4 w-4" />
                  )}
                </button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
                  className="h-8 w-8"
                  title="Heading 1"
                >
                  <Heading1 className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
                  className="h-8 w-8"
                  title="Heading 2"
                >
                  <Heading2 className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
                  className="h-8 w-8"
                  title="Heading 3"
                >
                  <Heading3 className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => editor?.chain().focus().toggleBold().run()}
                  className="h-8 w-8"
                  title="Bold"
                >
                  <Bold className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => editor?.chain().focus().toggleItalic().run()}
                  className="h-8 w-8"
                  title="Italic"
                >
                  <Italic className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => editor?.chain().focus().toggleBulletList().run()}
                  className="h-8 w-8"
                  title="Bullet List"
                >
                  <List className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => editor?.chain().focus().toggleOrderedList().run()}
                  className="h-8 w-8"
                  title="Numbered List"
                >
                  <ListOrdered className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => editor?.chain().focus().toggleBlockquote().run()}
                  className="h-8 w-8"
                  title="Blockquote"
                >
                  <Quote className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    const url = window.prompt('Enter URL')
                    if (url) editor?.chain().focus().setLink({ href: url }).run()
                  }}
                  className="h-8 w-8"
                  title="Add Link"
                >
                  <Link2 className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => editor?.chain().focus().undo().run()}
                  className="h-8 w-8"
                  title="Undo"
                >
                  <Undo2 className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => editor?.chain().focus().redo().run()}
                  className="h-8 w-8"
                  title="Redo"
                >
                  <Redo2 className="h-4 w-4" />
                </Button>
              </div>

              <div className="flex items-center gap-2">
                <Badge
                  variant={
                    saveState === 'Saved'
                      ? 'default'
                      : saveState === 'Save failed'
                      ? 'danger'
                      : 'warning'
                  }
                >
                  {saveState}
                </Badge>
                {saveState === 'Save failed' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => editor && persistActivePage(title, editor.getHTML())}
                  >
                    Retry
                  </Button>
                )}
                {isConfigured && (
                  <>
                    <Button
                      variant={historyOpen ? 'secondary' : 'ghost'}
                      size="sm"
                      onClick={() => {
                        setHistoryOpen((p) => !p)
                        setCommentsOpen(false)
                      }}
                      aria-label="Toggle version history"
                    >
                      <History className="h-4 w-4 text-slate-600" />
                      <span className="hidden sm:inline">History ({versions.length})</span>
                    </Button>
                    <Button
                      variant={commentsOpen ? 'secondary' : 'ghost'}
                      size="sm"
                      onClick={() => {
                        setCommentsOpen((p) => !p)
                        setHistoryOpen(false)
                      }}
                      aria-label="Toggle comments"
                    >
                      <MessageSquare className="h-4 w-4 text-slate-600" />
                      <span className="hidden sm:inline">Comments ({comments.length})</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeleteTarget(activeDoc)}
                      aria-label="Delete page"
                      title="Delete page"
                    >
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  </>
                )}
              </div>
            </div>

            {saveError && (
              <div className="mx-6 mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{saveError}</span>
              </div>
            )}

            {/* Title & Editor */}
            <div className="flex-1 overflow-y-auto px-6 py-6">
              <div className="mx-auto max-w-3xl">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value)
                    setSaveState('Unsaved')
                  }}
                  placeholder="Untitled Page"
                  aria-label="Page title"
                  className="w-full bg-transparent text-2xl font-bold text-slate-900 placeholder:text-slate-300 focus:outline-none"
                />
                <p className="mt-1 mb-5 text-xs text-slate-400">
                  Last updated {new Date(activeDoc.updatedAt).toLocaleString()}
                </p>
                <EditorContent editor={editor} />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Version History Panel (Desktop side panel, Mobile drawer) */}
      {historyOpen && activeDoc && (
        <aside
          aria-label="Version history panel"
          className="fixed inset-0 z-40 flex flex-col bg-white p-4 md:static md:z-auto md:w-80 md:shrink-0 md:border-l md:border-slate-200/80 md:bg-slate-50/40"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Version History ({versions.length})
            </h3>
            <button
              type="button"
              onClick={() => setHistoryOpen(false)}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-200/70"
              aria-label="Close version history"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {versionsError && (
            <div className="mt-3 flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{versionsError}</span>
            </div>
          )}

          <div className="mt-3 flex-1 space-y-2 overflow-y-auto">
            {loadingVersions ? (
              <div className="flex items-center justify-center py-8 text-xs text-slate-500">
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin text-teal-600" />
                Loading history...
              </div>
            ) : versions.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                No previous versions yet. Edits are snapshotted automatically.
              </p>
            ) : (
              versions.map((v) => {
                const isPreviewing = previewVersion?.id === v.id
                const member = members.find((m) => m.userId === v.savedBy)
                const author =
                  v.savedBy === user?.id
                    ? 'You'
                    : member?.fullName || member?.email || 'Workspace Member'

                return (
                  <div
                    key={v.id}
                    className={cn(
                      'rounded-lg border p-2.5 text-xs transition-colors',
                      isPreviewing ? 'border-teal-500 bg-teal-50/40' : 'border-slate-200 bg-white'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setPreviewVersion(isPreviewing ? null : v)}
                      className="w-full text-left"
                    >
                      <p className="font-semibold text-slate-900 truncate">{v.title}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {author} · {new Date(v.createdAt).toLocaleString()}
                      </p>
                    </button>
                    {isPreviewing && (
                      <div className="mt-2 space-y-2 border-t border-slate-200 pt-2">
                        <div className="max-h-32 overflow-y-auto rounded bg-slate-50 p-2 text-[11px] text-slate-700">
                          {v.content.replace(/<[^>]+>/g, ' ').trim() || '(Empty)'}
                        </div>
                        <Button
                          size="sm"
                          className="h-7 w-full text-xs"
                          onClick={() => setRestoreConfirmVersion(v)}
                        >
                          Restore this version
                        </Button>
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>
        </aside>
      )}

      {/* Restore Version Confirmation Dialog */}
      {restoreConfirmVersion && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="restore-version-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <h2 id="restore-version-title" className="text-base font-semibold text-slate-900">
              Restore Version
            </h2>
            <p className="mt-2 text-xs text-slate-600">
              Restore &ldquo;{restoreConfirmVersion.title}&rdquo;? Your current page content will be
              saved as a version snapshot first.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={restoring}
                onClick={() => setRestoreConfirmVersion(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={restoring}
                onClick={handleConfirmRestore}
              >
                {restoring ? 'Restoring...' : 'Confirm Restore'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Comments Panel (Desktop side panel, Mobile drawer) */}
      {commentsOpen && activeDoc && (
        <aside
          aria-label="Page comments panel"
          className="fixed inset-0 z-40 flex flex-col bg-white p-4 md:static md:z-auto md:w-80 md:shrink-0 md:border-l md:border-slate-200/80 md:bg-slate-50/40"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Comments ({comments.length})
            </h3>
            <button
              type="button"
              onClick={() => setCommentsOpen(false)}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-200/70"
              aria-label="Close comments"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {commentsError && (
            <div className="mt-3 flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{commentsError}</span>
            </div>
          )}

          <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto">
            {loadingComments ? (
              <div className="flex items-center justify-center py-8 text-xs text-slate-500">
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin text-teal-600" />
                Loading comments...
              </div>
            ) : comments.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                No comments yet. Start a discussion below.
              </p>
            ) : (
              comments.map((c) => {
                const isOwn = c.authorId === user?.id
                const member = members.find((m) => m.userId === c.authorId)
                const authorName = isOwn
                  ? 'You'
                  : member?.fullName || member?.email || 'Workspace Member'

                return (
                  <div key={c.id} className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">{authorName}</span>
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] text-slate-400">
                          {new Date(c.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        {isOwn && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCommentId(c.id)
                                setEditCommentDraft(c.content)
                              }}
                              className="rounded p-0.5 text-slate-400 hover:text-slate-700"
                              aria-label="Edit comment"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteCommentTarget(c)}
                              className="rounded p-0.5 text-slate-400 hover:text-red-600"
                              aria-label="Delete comment"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    {editingCommentId === c.id ? (
                      <div className="mt-1.5 flex gap-1.5">
                        <Input
                          value={editCommentDraft}
                          onChange={(e) => setEditCommentDraft(e.target.value)}
                          className="h-7 text-xs"
                          aria-label="Edit comment input"
                        />
                        <Button
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={async () => {
                            if (!supabase || !activeWorkspace || !user) return
                            const { error: uErr } = await updatePageComment(supabase, {
                              workspaceId: activeWorkspace.id,
                              pageId: activeDoc.id,
                              commentId: c.id,
                              authorId: user.id,
                              content: editCommentDraft,
                            })
                            if (uErr) {
                              setCommentsError(uErr)
                              return
                            }
                            setComments((prev) =>
                              prev.map((item) =>
                                item.id === c.id ? { ...item, content: editCommentDraft.trim() } : item
                              )
                            )
                            setEditingCommentId(null)
                          }}
                        >
                          Save
                        </Button>
                      </div>
                    ) : (
                      <p className="mt-1 text-slate-700 whitespace-pre-wrap">{c.content}</p>
                    )}
                  </div>
                )
              })
            )}
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault()
              if (postingComment || !supabase || !activeWorkspace || !user) return
              if (!commentDraft.trim()) {
                setCommentsError('Comment cannot be empty.')
                return
              }
              setCommentsError(null)
              setPostingComment(true)
              const { data, error: pErr } = await createPageComment(supabase, {
                workspaceId: activeWorkspace.id,
                pageId: activeDoc.id,
                authorId: user.id,
                content: commentDraft,
              })
              setPostingComment(false)
              if (pErr) {
                setCommentsError(pErr)
                return
              }
              if (data) {
                setComments((prev) => [...prev, data])
                setCommentDraft('')
              }
            }}
            className="mt-3 flex gap-1.5 border-t border-slate-200 pt-3"
          >
            <Input
              value={commentDraft}
              onChange={(e) => setCommentDraft(e.target.value)}
              placeholder="Add a comment..."
              aria-label="New comment input"
              className="h-8 text-xs"
              disabled={postingComment}
            />
            <Button type="submit" size="icon" className="h-8 w-8 shrink-0" disabled={postingComment} aria-label="Post comment">
              <Send className="h-3.5 w-3.5" />
            </Button>
          </form>
        </aside>
      )}

      {/* Delete Comment Confirmation Dialog */}
      {deleteCommentTarget && activeDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-comment-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <h2 id="delete-comment-title" className="text-base font-semibold text-slate-900">
              Delete Comment
            </h2>
            <p className="mt-2 text-xs text-slate-600">
              Are you sure you want to delete this comment?
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setDeleteCommentTarget(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={async () => {
                  if (!supabase || !activeWorkspace || !user) return
                  const { error: dErr } = await deletePageComment(supabase, {
                    workspaceId: activeWorkspace.id,
                    pageId: activeDoc.id,
                    commentId: deleteCommentTarget.id,
                    authorId: user.id,
                  })
                  if (dErr) {
                    setCommentsError(dErr)
                    setDeleteCommentTarget(null)
                    return
                  }
                  setComments((prev) => prev.filter((item) => item.id !== deleteCommentTarget.id))
                  setDeleteCommentTarget(null)
                }}
              >
                Confirm Delete
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Page Confirmation Dialog */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-page-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <h2 id="delete-page-title" className="text-base font-semibold text-slate-900">
              Delete Page
            </h2>
            <p className="mt-2 text-xs text-slate-600">
              Are you sure you want to delete &ldquo;{deleteTarget.title}&rdquo;?
              {pages.some((p) => p.parentId === deleteTarget.id) &&
                ' Any nested subpages will be moved to top-level.'}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={deleting}
                onClick={handleConfirmDelete}
              >
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
