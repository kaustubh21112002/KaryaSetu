import { useEffect, useState, type FormEvent } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import LinkExtension from '@tiptap/extension-link'
import {
  AlertCircle,
  Bold,
  BookOpen,
  Heading1,
  Heading2,
  History,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  MessageSquare,
  Plus,
  Save,
  Search,
  Trash2,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/auth/AuthContext'
import { useWorkspace } from '@/features/workspaces/WorkspaceContext'
import { DEMO_DOCS } from '@/data/mockData'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/shared/EmptyState'
import { cn } from '@/lib/utils'

interface KnowledgeDoc {
  id: string
  parentId: string | null
  collection: string
  title: string
  content: string
  updatedAt: string
  createdBy: string
}

interface DocVersion {
  id: string
  title: string
  content: string
  createdAt: string
}

interface DocComment {
  id: string
  content: string
  createdAt: string
}

export function KnowledgePage() {
  const { user, isConfigured } = useAuth()
  const { activeWorkspace } = useWorkspace()

  const [docs, setDocs] = useState<KnowledgeDoc[]>([])
  const [selectedId, setSelectedId] = useState<string>('')
  const [searchQuery, setSearchQuery] = useState('')
  const [title, setTitle] = useState('')
  const [saveStatus, setSaveStatus] = useState<'Saved' | 'Unsaved changes' | 'Saving...'>('Saved')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [versions, setVersions] = useState<DocVersion[]>([])
  const [comments, setComments] = useState<DocComment[]>([])
  const [commentDraft, setCommentDraft] = useState('')
  const [sidePanel, setSidePanel] = useState<'none' | 'history' | 'comments'>('none')

  const activeDoc = docs.find((d) => d.id === selectedId) ?? null

  const editor = useEditor({
    extensions: [
      StarterKit,
      LinkExtension.configure({ openOnClick: false }),
    ],
    content: '',
    editorProps: {
      attributes: {
        class:
          'prose prose-sm prose-slate max-w-none min-h-[320px] focus:outline-none px-1 py-2 text-slate-800',
      },
    },
    onUpdate: () => {
      setSaveStatus('Unsaved changes')
    },
  })

  // Load documents
  useEffect(() => {
    const loadDocs = async () => {
      if (!supabase || !isConfigured || !activeWorkspace) {
        const mapped: KnowledgeDoc[] = DEMO_DOCS.map((d) => ({
          id: d.id,
          parentId: null,
          collection: d.category,
          title: d.title,
          content: `<p>${d.content.replace(/\n/g, '<br/>')}</p>`,
          updatedAt: d.updatedAt,
          createdBy: 'usr-1',
        }))
        setDocs(mapped)
        setSelectedId(mapped[0]?.id ?? '')
        setLoading(false)
        return
      }

      setLoading(true)
      setError(null)
      const { data, error: err } = await supabase
        .from('pages')
        .select('id, parent_id, collection, title, content, updated_at, created_by')
        .eq('workspace_id', activeWorkspace.id)
        .order('updated_at', { ascending: false })

      if (err) {
        setError(err.message)
        setLoading(false)
        return
      }

      const mapped: KnowledgeDoc[] = (data ?? []).map((p) => ({
        id: p.id,
        parentId: p.parent_id,
        collection: p.collection,
        title: p.title,
        content: p.content,
        updatedAt: new Date(p.updated_at).toLocaleString(),
        createdBy: p.created_by,
      }))
      setDocs(mapped)
      if (mapped.length > 0) setSelectedId(mapped[0].id)
      setLoading(false)
    }

    loadDocs()
  }, [activeWorkspace?.id, isConfigured])

  // Sync editor content when selected document changes
  useEffect(() => {
    if (!activeDoc || !editor) return
    setTitle(activeDoc.title)
    editor.commands.setContent(activeDoc.content || '<p></p>')
    setSaveStatus('Saved')

    if (supabase && isConfigured) {
      supabase
        .from('page_versions')
        .select('id, title, content, created_at')
        .eq('page_id', activeDoc.id)
        .order('created_at', { ascending: false })
        .limit(10)
        .then(({ data }) => {
          setVersions(
            (data ?? []).map((v) => ({
              id: v.id,
              title: v.title,
              content: v.content,
              createdAt: new Date(v.created_at).toLocaleString(),
            }))
          )
        })

      supabase
        .from('page_comments')
        .select('id, content, created_at')
        .eq('page_id', activeDoc.id)
        .order('created_at', { ascending: true })
        .then(({ data }) => {
          setComments(
            (data ?? []).map((c) => ({
              id: c.id,
              content: c.content,
              createdAt: new Date(c.created_at).toLocaleString(),
            }))
          )
        })
    }
  }, [activeDoc?.id, editor, isConfigured])

  const handleCreatePage = async () => {
    setError(null)
    if (!supabase || !isConfigured || !activeWorkspace || !user) {
      setError('Connect Supabase to create and persist new documents.')
      return
    }

    const { data, error: err } = await supabase
      .from('pages')
      .insert({
        workspace_id: activeWorkspace.id,
        collection: 'General',
        title: 'Untitled Page',
        content: '<p>Start writing here...</p>',
        created_by: user.id,
        updated_by: user.id,
      })
      .select()
      .single()

    if (err) {
      setError(err.message)
      return
    }

    const created: KnowledgeDoc = {
      id: data.id,
      parentId: data.parent_id,
      collection: data.collection,
      title: data.title,
      content: data.content,
      updatedAt: new Date(data.updated_at).toLocaleString(),
      createdBy: data.created_by,
    }
    setDocs((prev) => [created, ...prev])
    setSelectedId(created.id)
  }

  const handleSave = async () => {
    if (!activeDoc || !editor) return
    setError(null)
    const html = editor.getHTML()

    if (!supabase || !isConfigured || !activeWorkspace || !user) {
      setDocs((prev) =>
        prev.map((d) => (d.id === activeDoc.id ? { ...d, title, content: html } : d))
      )
      setSaveStatus('Saved')
      return
    }

    setSaveStatus('Saving...')
    const { error: updErr } = await supabase
      .from('pages')
      .update({
        title: title.trim() || 'Untitled Page',
        content: html,
        updated_by: user.id,
      })
      .eq('id', activeDoc.id)

    if (updErr) {
      setError(updErr.message)
      setSaveStatus('Unsaved changes')
      return
    }

    await supabase.from('page_versions').insert({
      page_id: activeDoc.id,
      workspace_id: activeWorkspace.id,
      title: title.trim() || 'Untitled Page',
      content: html,
      saved_by: user.id,
    })

    setSaveStatus('Saved')
  }

  const handleDelete = async () => {
    if (!activeDoc || !supabase || !isConfigured) return
    const { error: delErr } = await supabase.from('pages').delete().eq('id', activeDoc.id)
    if (delErr) {
      setError(delErr.message)
      return
    }
    const remaining = docs.filter((d) => d.id !== activeDoc.id)
    setDocs(remaining)
    setSelectedId(remaining[0]?.id ?? '')
  }

  const handleAddComment = async (e: FormEvent) => {
    e.preventDefault()
    if (!commentDraft.trim() || !activeDoc || !supabase || !activeWorkspace || !user) return
    const { data, error: cErr } = await supabase
      .from('page_comments')
      .insert({
        page_id: activeDoc.id,
        workspace_id: activeWorkspace.id,
        author_id: user.id,
        content: commentDraft.trim(),
      })
      .select()
      .single()

    if (cErr) {
      setError(cErr.message)
      return
    }
    setComments((prev) => [
      ...prev,
      { id: data.id, content: data.content, createdAt: new Date(data.created_at).toLocaleString() },
    ])
    setCommentDraft('')
  }

  const filteredDocs = docs.filter((d) =>
    d.title.toLowerCase().includes(searchQuery.trim().toLowerCase())
  )

  return (
    <div className="mx-auto flex h-[calc(100vh-7.5rem)] max-w-6xl overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-xs">
      {/* Left Document Navigation */}
      <aside className="w-64 shrink-0 border-r border-slate-200/80 bg-slate-50/60 p-3 flex flex-col">
        <div className="flex items-center justify-between pb-2">
          <span className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
            Knowledge
          </span>
          <Button size="sm" variant="ghost" onClick={handleCreatePage} className="h-7 px-2 text-xs">
            <Plus className="h-3.5 w-3.5" />
            New
          </Button>
        </div>

        <div className="relative mb-3">
          <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search docs..."
            className="h-8 pl-8 text-xs"
          />
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto">
          {filteredDocs.map((doc) => (
            <button
              key={doc.id}
              type="button"
              onClick={() => setSelectedId(doc.id)}
              className={cn(
                'flex w-full flex-col rounded-lg px-2.5 py-2 text-left transition-colors',
                doc.id === activeDoc?.id
                  ? 'bg-teal-50 text-teal-900'
                  : 'text-slate-700 hover:bg-slate-100'
              )}
            >
              <span className="truncate text-sm font-medium">{doc.title}</span>
              <span className="text-[11px] text-slate-400">{doc.collection}</span>
            </button>
          ))}
        </div>
      </aside>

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
            <EmptyState
              icon={BookOpen}
              title="No documents yet"
              description="Create your first knowledge page to document processes and playbooks."
              actionLabel="New Page"
              onAction={handleCreatePage}
            />
          </div>
        ) : (
          <>
            {/* Formatting Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
              <div className="flex flex-wrap items-center gap-1">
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
                  onClick={() => {
                    const url = window.prompt('Enter URL')
                    if (url) editor?.chain().focus().setLink({ href: url }).run()
                  }}
                  className="h-8 w-8"
                  title="Add Link"
                >
                  <Link2 className="h-4 w-4" />
                </Button>
              </div>

              <div className="flex items-center gap-2">
                <Badge variant={saveStatus === 'Saved' ? 'default' : 'warning'}>{saveStatus}</Badge>
                <Button size="sm" onClick={handleSave}>
                  <Save className="h-3.5 w-3.5" />
                  Save
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setSidePanel((p) => (p === 'history' ? 'none' : 'history'))}
                  title="Version History"
                >
                  <History className="h-4 w-4 text-slate-600" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setSidePanel((p) => (p === 'comments' ? 'none' : 'comments'))}
                  title="Comments"
                >
                  <MessageSquare className="h-4 w-4 text-slate-600" />
                </Button>
                {isConfigured && (
                  <Button variant="ghost" size="icon" onClick={handleDelete} title="Delete Page">
                    <Trash2 className="h-4 w-4 text-red-500" />
                  </Button>
                )}
              </div>
            </div>

            {/* Title & Editor */}
            <div className="flex-1 overflow-y-auto px-6 py-5">
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value)
                  setSaveStatus('Unsaved changes')
                }}
                placeholder="Document title..."
                className="w-full bg-transparent text-2xl font-bold text-slate-900 placeholder:text-slate-300 focus:outline-none"
              />
              <p className="mt-1 mb-4 text-xs text-slate-400">
                Collection: {activeDoc.collection} · Last edited {activeDoc.updatedAt}
              </p>
              <EditorContent editor={editor} />
            </div>
          </>
        )}
      </div>

      {/* Optional Side Panel: Version History or Comments */}
      {sidePanel !== 'none' && activeDoc && (
        <aside className="hidden w-72 shrink-0 border-l border-slate-200/80 bg-slate-50/40 p-4 lg:flex lg:flex-col">
          <p className="border-b border-slate-200 pb-2 text-xs font-semibold text-slate-900 uppercase">
            {sidePanel === 'history' ? 'Version History' : 'Comments'}
          </p>

          {sidePanel === 'history' ? (
            <div className="mt-3 flex-1 space-y-2 overflow-y-auto">
              {versions.length === 0 ? (
                <p className="text-xs text-slate-500">Save the document to record a version.</p>
              ) : (
                versions.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setTitle(v.title)
                      editor?.commands.setContent(v.content)
                      setSaveStatus('Unsaved changes')
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-left text-xs hover:bg-slate-50"
                  >
                    <p className="font-semibold text-slate-900 truncate">{v.title}</p>
                    <p className="text-slate-400">{v.createdAt}</p>
                  </button>
                ))
              )}
            </div>
          ) : (
            <div className="mt-3 flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 space-y-2 overflow-y-auto">
                {comments.map((c) => (
                  <div key={c.id} className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs">
                    <p className="text-slate-700">{c.content}</p>
                    <p className="mt-1 text-[10px] text-slate-400">{c.createdAt}</p>
                  </div>
                ))}
              </div>
              <form onSubmit={handleAddComment} className="mt-2 flex gap-1.5">
                <Input
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  placeholder="Add a comment..."
                  className="h-8 text-xs"
                />
                <Button type="submit" size="sm" className="h-8">
                  Post
                </Button>
              </form>
            </div>
          )}
        </aside>
      )}
    </div>
  )
}
