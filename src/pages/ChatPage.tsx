import { useEffect, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  CheckSquare,
  Edit2,
  Hash,
  Info,
  Loader2,
  Lock,
  MessageSquareReply,
  Plus,
  Send,
  Smile,
  Trash2,
  X,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/auth/AuthContext'
import { useWorkspace } from '@/features/workspaces/WorkspaceContext'
import { DEMO_CHANNELS, DEMO_MESSAGES } from '@/data/mockData'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/shared/EmptyState'
import { ConvertMessageToTaskModal } from '@/features/tasks/ConvertMessageToTaskModal'
import { cn } from '@/lib/utils'

interface ChatChannel {
  id: string
  name: string
  description: string
  isPrivate: boolean
  unreadCount: number
}

interface ChatMessage {
  id: string
  channelId: string
  parentMessageId: string | null
  senderId: string
  senderName: string
  senderInitials: string
  content: string
  isEdited: boolean
  timestamp: string
  reactions: Record<string, number>
}

const QUICK_EMOJIS = ['👍', '✅', '🎉']

export function ChatPage() {
  const { user, isConfigured } = useAuth()
  const { activeWorkspace } = useWorkspace()

  const [channels, setChannels] = useState<ChatChannel[]>([])
  const [activeChannelId, setActiveChannelId] = useState<string>('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [draft, setDraft] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState('')

  const [showCreateChannel, setShowCreateChannel] = useState(false)
  const [newChannelName, setNewChannelName] = useState('')
  const [newChannelPrivate, setNewChannelPrivate] = useState(false)

  const [activeThreadId, setActiveThreadId] = useState<string | null>(null)
  const [threadDraft, setThreadDraft] = useState('')
  const [showDetails, setShowDetails] = useState(true)
  const [convertMsg, setConvertMsg] = useState<{ id: string; content: string } | null>(null)
  const [linkedMessageIds, setLinkedMessageIds] = useState<Record<string, string>>({})

  const activeChannel = channels.find((c) => c.id === activeChannelId) ?? channels[0]
  const topLevelMessages = messages.filter(
    (m) => m.channelId === activeChannel?.id && !m.parentMessageId
  )
  const threadParent = messages.find((m) => m.id === activeThreadId) ?? null
  const threadReplies = messages.filter((m) => m.parentMessageId === activeThreadId)

  // Load channels
  useEffect(() => {
    const loadChannels = async () => {
      if (!supabase || !isConfigured || !activeWorkspace) {
        setChannels(DEMO_CHANNELS)
        setActiveChannelId(DEMO_CHANNELS[0].id)
        setMessages(
          DEMO_MESSAGES.map((m) => ({
            id: m.id,
            channelId: m.channelId,
            parentMessageId: null,
            senderId: 'usr-1',
            senderName: m.senderName,
            senderInitials: m.senderInitials,
            content: m.content,
            isEdited: false,
            timestamp: m.timestamp,
            reactions: {},
          }))
        )
        setLoading(false)
        return
      }

      setLoading(true)
      setError(null)
      const { data, error: chErr } = await supabase
        .from('channels')
        .select('id, name, description, is_private')
        .eq('workspace_id', activeWorkspace.id)
        .order('created_at', { ascending: true })

      if (chErr) {
        setError(chErr.message)
        setLoading(false)
        return
      }

      const mapped: ChatChannel[] = (data ?? []).map((c) => ({
        id: c.id,
        name: c.name,
        description: c.description,
        isPrivate: c.is_private,
        unreadCount: 0,
      }))
      setChannels(mapped)
      if (mapped.length > 0) setActiveChannelId(mapped[0].id)
      setLoading(false)
    }

    loadChannels()
  }, [activeWorkspace?.id, isConfigured])

  // Load messages & subscribe to Realtime
  useEffect(() => {
    if (!supabase || !isConfigured || !activeChannel?.id) return

    const fetchMessages = async () => {
      const { data, error: msgErr } = await supabase!
        .from('messages')
        .select('id, channel_id, parent_message_id, sender_id, content, is_edited, created_at')
        .eq('channel_id', activeChannel.id)
        .order('created_at', { ascending: true })

      if (msgErr) {
        setError(msgErr.message)
        return
      }

      setMessages(
        (data ?? []).map((m) => ({
          id: m.id,
          channelId: m.channel_id,
          parentMessageId: m.parent_message_id,
          senderId: m.sender_id,
          senderName: m.sender_id === user?.id ? 'You' : 'Team Member',
          senderInitials: m.sender_id === user?.id ? 'ME' : 'TM',
          content: m.content,
          isEdited: m.is_edited,
          timestamp: new Date(m.created_at).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
          reactions: {},
        }))
      )
    }

    fetchMessages()

    const channelSub = supabase
      .channel(`room:${activeChannel.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `channel_id=eq.${activeChannel.id}`,
        },
        () => {
          fetchMessages()
        }
      )
      .subscribe()

    return () => {
      supabase?.removeChannel(channelSub)
    }
  }, [activeChannel?.id, isConfigured, user?.id])

  const handleCreateChannel = async (e: FormEvent) => {
    e.preventDefault()
    const clean = newChannelName.trim().toLowerCase().replace(/\s+/g, '-')
    if (!clean) return
    setError(null)

    if (!supabase || !isConfigured || !activeWorkspace || !user) {
      setError('Connect Supabase to persist new channels.')
      return
    }

    const { data, error: err } = await supabase
      .from('channels')
      .insert({
        workspace_id: activeWorkspace.id,
        name: clean,
        is_private: newChannelPrivate,
        created_by: user.id,
      })
      .select()
      .single()

    if (err) {
      setError(err.message)
      return
    }

    const created: ChatChannel = {
      id: data.id,
      name: data.name,
      description: data.description,
      isPrivate: data.is_private,
      unreadCount: 0,
    }
    setChannels((prev) => [...prev, created])
    setActiveChannelId(created.id)
    setNewChannelName('')
    setShowCreateChannel(false)
  }

  const handleSend = async (e: FormEvent, parentId: string | null = null) => {
    e.preventDefault()
    const text = (parentId ? threadDraft : draft).trim()
    if (!text || !activeChannel) return
    setError(null)

    if (!supabase || !isConfigured || !activeWorkspace || !user) {
      setError('Connect Supabase to send persisted messages.')
      return
    }

    const { error: sendErr } = await supabase.from('messages').insert({
      workspace_id: activeWorkspace.id,
      channel_id: activeChannel.id,
      parent_message_id: parentId,
      sender_id: user.id,
      content: text,
    })

    if (sendErr) {
      setError(sendErr.message)
      return
    }

    if (parentId) setThreadDraft('')
    else setDraft('')
  }

  const handleSaveEdit = async (msgId: string) => {
    if (!editDraft.trim() || !supabase) return
    const { error: editErr } = await supabase
      .from('messages')
      .update({ content: editDraft.trim(), is_edited: true })
      .eq('id', msgId)
    if (editErr) setError(editErr.message)
    setEditingId(null)
  }

  const handleDelete = async (msgId: string) => {
    if (!supabase) return
    const { error: delErr } = await supabase.from('messages').delete().eq('id', msgId)
    if (delErr) setError(delErr.message)
  }

  const handleReaction = async (msgId: string, emoji: string) => {
    if (!supabase || !user) return
    await supabase.from('message_reactions').insert({
      message_id: msgId,
      user_id: user.id,
      emoji,
    })
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-7.5rem)] max-w-6xl overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-xs">
      {/* Column 1: Channel & Conversation Sidebar */}
      <aside className="w-60 shrink-0 border-r border-slate-200/80 bg-slate-50/60 p-3 flex flex-col">
        <div className="flex items-center justify-between px-2 pb-2">
          <span className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
            Channels
          </span>
          <button
            type="button"
            onClick={() => setShowCreateChannel((p) => !p)}
            className="rounded p-1 text-slate-500 hover:bg-slate-200/70"
            aria-label="Create channel"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        {showCreateChannel && (
          <form onSubmit={handleCreateChannel} className="mb-3 space-y-2 rounded-lg border border-slate-200 bg-white p-2.5">
            <Input
              value={newChannelName}
              onChange={(e) => setNewChannelName(e.target.value)}
              placeholder="channel-name"
              className="h-8 text-xs"
            />
            <label className="flex items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={newChannelPrivate}
                onChange={(e) => setNewChannelPrivate(e.target.checked)}
              />
              Private channel
            </label>
            <Button type="submit" size="sm" className="w-full h-7 text-xs">
              Create
            </Button>
          </form>
        )}

        <div className="flex-1 space-y-1 overflow-y-auto">
          {channels.map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => {
                setActiveChannelId(ch.id)
                setActiveThreadId(null)
              }}
              className={cn(
                'flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-sm transition-colors',
                ch.id === activeChannel?.id
                  ? 'bg-teal-50 font-medium text-teal-800'
                  : 'text-slate-600 hover:bg-slate-100'
              )}
            >
              <span className="flex items-center gap-2 truncate">
                {ch.isPrivate ? <Lock className="h-3.5 w-3.5 shrink-0" /> : <Hash className="h-3.5 w-3.5 shrink-0" />}
                <span className="truncate">{ch.name}</span>
              </span>
              {ch.unreadCount > 0 && (
                <Badge variant="default" className="px-1.5 py-0 text-[10px]">
                  {ch.unreadCount}
                </Badge>
              )}
            </button>
          ))}
        </div>
      </aside>

      {/* Column 2: Main Message Area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
          <div>
            <h2 className="flex items-center gap-1.5 text-base font-semibold text-slate-900">
              {activeChannel?.isPrivate ? (
                <Lock className="h-4 w-4 text-slate-400" />
              ) : (
                <Hash className="h-4 w-4 text-slate-400" />
              )}
              {activeChannel?.name ?? 'Select a channel'}
            </h2>
            <p className="text-xs text-slate-500">{activeChannel?.description}</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setShowDetails((p) => !p)}
            aria-label="Toggle details panel"
          >
            <Info className="h-4 w-4 text-slate-500" />
          </Button>
        </div>

        {error && (
          <div className="mx-5 mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {loading ? (
            <div className="flex h-full items-center justify-center text-sm text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-teal-600" />
              Loading messages...
            </div>
          ) : topLevelMessages.length === 0 ? (
            <EmptyState
              icon={Hash}
              title={`No messages in #${activeChannel?.name ?? 'channel'}`}
              description="Send the first message below to start collaborating."
            />
          ) : (
            topLevelMessages.map((msg) => {
              const isOwn = msg.senderId === user?.id
              return (
                <div
                  key={msg.id}
                  className="group flex items-start justify-between gap-3 rounded-lg p-2 hover:bg-slate-50"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
                      {msg.senderInitials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{msg.senderName}</span>
                        <span className="text-xs text-slate-400">{msg.timestamp}</span>
                        {msg.isEdited && <span className="text-[11px] text-slate-400">(edited)</span>}
                      </div>

                      {editingId === msg.id ? (
                        <div className="mt-1 flex gap-2">
                          <Input
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            className="h-8 text-sm"
                          />
                          <Button size="sm" onClick={() => handleSaveEdit(msg.id)}>
                            Save
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <>
                          <p className="mt-1 text-sm text-slate-700 leading-relaxed">{msg.content}</p>
                          {linkedMessageIds[msg.id] && (
                            <a
                              href="/app/tasks"
                              className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-700 hover:underline"
                            >
                              <CheckSquare className="h-3 w-3" />
                              Linked to Task
                            </a>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 shrink-0">
                    {QUICK_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => handleReaction(msg.id, emoji)}
                        className="rounded p-1 text-xs hover:bg-slate-200/70"
                        title={`React with ${emoji}`}
                      >
                        {emoji}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveThreadId(msg.id)
                        setShowDetails(true)
                      }}
                      className="rounded p-1 text-slate-500 hover:bg-slate-200/70"
                      title="Reply in thread"
                    >
                      <MessageSquareReply className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConvertMsg({ id: msg.id, content: msg.content })}
                      className="rounded p-1 text-teal-600 hover:bg-teal-50"
                      title="Create Task"
                    >
                      <CheckSquare className="h-3.5 w-3.5" />
                    </button>
                    {isOwn && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(msg.id)
                            setEditDraft(msg.content)
                          }}
                          className="rounded p-1 text-slate-500 hover:bg-slate-200/70"
                          title="Edit message"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(msg.id)}
                          className="rounded p-1 text-red-500 hover:bg-red-50"
                          title="Delete message"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </div>

        <form onSubmit={(e) => handleSend(e, null)} className="flex items-center gap-2 border-t border-slate-100 p-3">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Message #${activeChannel?.name ?? 'channel'}...`}
            aria-label="Message input"
          />
          <Button type="submit" size="icon" aria-label="Send message">
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </div>

      {/* Column 3: Optional Contextual Details / Thread Panel */}
      {showDetails && (
        <aside className="hidden w-72 shrink-0 border-l border-slate-200/80 bg-slate-50/40 p-4 lg:flex lg:flex-col">
          {threadParent ? (
            <div className="flex h-full flex-col">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-xs font-semibold text-slate-900 uppercase">Thread</span>
                <button
                  type="button"
                  onClick={() => setActiveThreadId(null)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-200/70"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3 text-xs">
                <p className="font-semibold text-slate-900">{threadParent.senderName}</p>
                <p className="mt-1 text-slate-700">{threadParent.content}</p>
              </div>
              <div className="mt-3 flex-1 space-y-2 overflow-y-auto">
                {threadReplies.map((r) => (
                  <div key={r.id} className="rounded-lg bg-white p-2.5 text-xs border border-slate-100">
                    <span className="font-semibold text-slate-900">{r.senderName}</span>
                    <p className="mt-1 text-slate-700">{r.content}</p>
                  </div>
                ))}
              </div>
              <form onSubmit={(e) => handleSend(e, threadParent.id)} className="mt-2 flex gap-1.5">
                <Input
                  value={threadDraft}
                  onChange={(e) => setThreadDraft(e.target.value)}
                  placeholder="Reply..."
                  className="h-8 text-xs"
                />
                <Button type="submit" size="sm" className="h-8 px-2.5">
                  <Send className="h-3.5 w-3.5" />
                </Button>
              </form>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 uppercase">
                <Smile className="h-4 w-4 text-teal-600" />
                Channel Details
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs space-y-1.5">
                <p className="font-semibold text-slate-900">#{activeChannel?.name}</p>
                <p className="text-slate-500">
                  {activeChannel?.description || 'No description provided.'}
                </p>
                <Badge variant="secondary" className="mt-1">
                  {activeChannel?.isPrivate ? 'Private Channel' : 'Public Channel'}
                </Badge>
              </div>
            </div>
          )}
        </aside>
      )}

      {convertMsg && (
        <ConvertMessageToTaskModal
          messageId={convertMsg.id}
          messageContent={convertMsg.content}
          onClose={() => setConvertMsg(null)}
          onSuccess={(taskId) => {
            setLinkedMessageIds((prev) => ({ ...prev, [convertMsg.id]: taskId }))
            setConvertMsg(null)
          }}
        />
      )}
    </div>
  )
}
