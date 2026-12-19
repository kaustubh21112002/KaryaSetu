import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  CheckSquare,
  Download,
  FileText,
  Hash,
  Loader2,
  Lock,
  MessageSquare,
  MessageSquareReply,
  PanelLeftClose,
  PanelLeftOpen,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Send,
  Smile,
  Trash2,
  User,
  X,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/auth/AuthContext'
import { useWorkspace } from '@/features/workspaces/WorkspaceContext'
import {
  createWorkspaceChannel,
  deleteOwnMessage,
  fetchConversationMessages,
  fetchMessageLocation,
  fetchWorkspaceChannels,
  fetchWorkspaceDirectConversations,
  getAttachmentSignedUrl,
  sendChannelMessage,
  sendDirectMessage,
  sendTemporaryMessage,
  sendThreadReply,
  startDirectConversation,
  subscribeToConversationRealtime,
  toggleMessageReaction,
  updateOwnMessage,
  uploadMessageAttachment,
  validateAttachmentFile,
  type DirectConversationSummary,
  type ExpiryHours,
  type MessageAttachmentItem,
  type RealtimeConnectionStatus,
  type WorkspaceChannel,
} from '@/features/messaging/messagingService'
import { DEMO_CHANNELS, DEMO_MESSAGES } from '@/data/mockData'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { EmptyState } from '@/components/shared/EmptyState'
import { ConversationAttachments, TemporaryMessageControl } from '@/features/chat-extras'
import { StarterKitEmptyState } from '@/features/onboarding/StarterKitEmptyState'
import { useStarterKitAction } from '@/features/onboarding/useStarterKitAction'
import { ConvertMessageToTaskModal } from '@/features/tasks/ConvertMessageToTaskModal'
import { cn } from '@/lib/utils'

const REACTION_EMOJIS = ['👍', '✅', '🎉', '❤️', '👀']

interface UiMessage {
  id: string
  parentMessageId: string | null
  senderId: string
  senderName: string
  senderInitials: string
  content: string
  isEdited?: boolean
  timestamp: string
  reactions?: Record<string, { count: number; reactedByMe: boolean }>
  attachments?: MessageAttachmentItem[]
  linkedTaskIds?: string[]
}

type ActiveTarget =
  | { type: 'channel'; id: string }
  | { type: 'dm'; id: string }
  | null

export function ChatPage() {
  const { user, isConfigured } = useAuth()
  const { activeWorkspace, members } = useWorkspace()

  const [channels, setChannels] = useState<WorkspaceChannel[]>([])
  const [conversations, setConversations] = useState<DirectConversationSummary[]>([])
  const [activeTarget, setActiveTarget] = useState<ActiveTarget>(null)
  const [messages, setMessages] = useState<UiMessage[]>([])

  const reloadChannels = useCallback(async () => {
    if (!isConfigured || !supabase || !user || !activeWorkspace) return
    const chRes = await fetchWorkspaceChannels(supabase, activeWorkspace.id)
    if (!chRes.error) {
      setChannels(chRes.data)
      if (chRes.data.length > 0) {
        setActiveTarget((prev) => prev ?? { type: 'channel', id: chRes.data[0].id })
      }
    }
  }, [isConfigured, user, activeWorkspace])

  const { run: runStarterKit, applying: applyingStarterKit, error: starterKitError } =
    useStarterKitAction(reloadChannels)

  const [loadingSidebar, setLoadingSidebar] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(true)

  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [expiryHours, setExpiryHours] = useState<ExpiryHours | null>(null)
  const [showFiles, setShowFiles] = useState(false)
  const [pickerMessageId, setPickerMessageId] = useState<string | null>(null)

  // Edit & Delete state
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState('')
  const [savingEdit, setSavingEdit] = useState(false)
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [realtimeStatus, setRealtimeStatus] = useState<RealtimeConnectionStatus>('idle')
  const [convertMsg, setConvertMsg] = useState<{ id: string; content: string } | null>(null)
  const [searchParams] = useSearchParams()
  const targetMessageId = searchParams.get('message')
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null)
  const handledDeepLinkRef = useRef<string | null>(null)

  // Thread state
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null)
  const [threadDraft, setThreadDraft] = useState('')
  const [sendingReply, setSendingReply] = useState(false)
  const [threadError, setThreadError] = useState<string | null>(null)

  // Create Channel Modal
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [newChannelName, setNewChannelName] = useState('')
  const [newChannelDesc, setNewChannelDesc] = useState('')
  const [channelFormError, setChannelFormError] = useState<string | null>(null)
  const [creatingChannel, setCreatingChannel] = useState(false)

  // New Direct Message Modal
  const [showDmModal, setShowDmModal] = useState(false)
  const [dmSearch, setDmSearch] = useState('')
  const [dmError, setDmError] = useState<string | null>(null)
  const [startingDm, setStartingDm] = useState(false)

  const activeChannel =
    activeTarget?.type === 'channel'
      ? channels.find((c) => c.id === activeTarget.id) ?? null
      : null

  const activeDm =
    activeTarget?.type === 'dm'
      ? conversations.find((c) => c.id === activeTarget.id) ?? null
      : null

  const getMemberLabel = (userId: string) => {
    const m = members.find((mem) => mem.userId === userId)
    return m?.fullName || m?.email || 'Workspace Member'
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showCreateModal && !creatingChannel) setShowCreateModal(false)
        if (showDmModal && !startingDm) setShowDmModal(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [showCreateModal, creatingChannel, showDmModal, startingDm])

  // Load workspace channels & direct conversations
  useEffect(() => {
    let cancelled = false

    async function loadSidebar() {
      if (!isConfigured || !supabase) {
        if (!cancelled) {
          setChannels(
            DEMO_CHANNELS.map((c) => ({
              id: c.id,
              workspaceId: 'demo',
              name: c.name,
              description: c.description,
              isPrivate: c.isPrivate,
            }))
          )
          setConversations([])
          setActiveTarget(DEMO_CHANNELS[0] ? { type: 'channel', id: DEMO_CHANNELS[0].id } : null)
          setError(null)
          setLoadingSidebar(false)
        }
        return
      }

      if (!user || !activeWorkspace) {
        if (!cancelled) {
          setChannels([])
          setConversations([])
          setActiveTarget(null)
          setLoadingSidebar(false)
        }
        return
      }

      setLoadingSidebar(true)
      setError(null)

      const [chRes, dmRes] = await Promise.all([
        fetchWorkspaceChannels(supabase, activeWorkspace.id),
        fetchWorkspaceDirectConversations(supabase, activeWorkspace.id, user.id),
      ])
      if (cancelled) return

      if (chRes.error) {
        setChannels([])
        setError(chRes.error)
      } else {
        setChannels(chRes.data)
        if (chRes.data.length > 0) {
          setActiveTarget((prev) => prev ?? { type: 'channel', id: chRes.data[0].id })
        }
      }

      if (!dmRes.error) {
        setConversations(dmRes.data)
      }

      setLoadingSidebar(false)
    }

    loadSidebar()
    return () => {
      cancelled = true
    }
  }, [activeWorkspace?.id, user?.id, isConfigured])

  // Handle ?message=<uuid> deep link
  useEffect(() => {
    if (!targetMessageId || !supabase || !isConfigured || !activeWorkspace || !user) return
    if (handledDeepLinkRef.current === `${activeWorkspace.id}:${targetMessageId}`) return
    handledDeepLinkRef.current = `${activeWorkspace.id}:${targetMessageId}`

    let cancelled = false
    fetchMessageLocation(supabase, activeWorkspace.id, targetMessageId).then(({ data, error: locErr }) => {
      if (cancelled) return
      if (locErr || !data) {
        setError(locErr ?? 'Source message not found or inaccessible.')
        return
      }
      if (data.channelId) {
        setActiveTarget({ type: 'channel', id: data.channelId })
      } else if (data.conversationId) {
        setActiveTarget({ type: 'dm', id: data.conversationId })
      }
      if (data.parentMessageId) {
        setActiveThreadId(data.parentMessageId)
      }
      setHighlightedMessageId(data.id)
    })

    return () => {
      cancelled = true
    }
  }, [targetMessageId, activeWorkspace?.id, user?.id, isConfigured])

  // Scroll highlighted message into view and clear highlight after 3s
  useEffect(() => {
    if (!highlightedMessageId) return
    const el = document.querySelector(`[data-message-id="${highlightedMessageId}"]`)
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
    const timer = setTimeout(() => {
      setHighlightedMessageId(null)
    }, 3000)
    return () => clearTimeout(timer)
  }, [highlightedMessageId, messages.length])

  // Load messages for active channel or DM
  useEffect(() => {
    let cancelled = false

    async function loadMessages() {
      if (!activeTarget) {
        setMessages([])
        return
      }

      if (!isConfigured || !supabase) {
        if (!cancelled && activeTarget.type === 'channel') {
          setMessages(
            DEMO_MESSAGES.filter((m) => m.channelId === activeTarget.id).map((m) => ({
              id: m.id,
              parentMessageId: null,
              senderId: 'usr-1',
              senderName: m.senderName,
              senderInitials: m.senderInitials,
              content: m.content,
              timestamp: m.timestamp,
            }))
          )
        }
        return
      }

      if (!activeWorkspace) return
      setLoadingMessages(true)
      setError(null)

      const queryTarget =
        activeTarget.type === 'channel'
          ? { channelId: activeTarget.id }
          : { conversationId: activeTarget.id }

      const { data, error: msgErr } = await fetchConversationMessages(
        supabase,
        activeWorkspace.id,
        queryTarget
      )
      if (cancelled) return

      if (msgErr) {
        setMessages([])
        setError(msgErr)
      } else {
        setMessages(
          data.map((m) => {
            const isMe = m.senderId === user?.id
            const label = isMe ? 'You' : getMemberLabel(m.senderId)
            return {
              id: m.id,
              parentMessageId: m.parentMessageId ?? null,
              senderId: m.senderId,
              senderName: label,
              senderInitials: isMe ? 'ME' : label.slice(0, 2).toUpperCase(),
              content: m.content,
              isEdited: m.isEdited,
              timestamp: new Date(m.createdAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              }),
              attachments: m.attachments ?? [],
              linkedTaskIds: m.linkedTaskIds ?? [],
            }
          })
        )
      }
      setLoadingMessages(false)
    }

    loadMessages()
    return () => {
      cancelled = true
    }
  }, [activeTarget?.type, activeTarget?.id, activeWorkspace?.id, isConfigured, user?.id])

  // Subscribe to Realtime updates for active channel or DM
  useEffect(() => {
    if (!supabase || !isConfigured || !activeWorkspace || !activeTarget) {
      setRealtimeStatus('idle')
      return
    }

    const unsubscribe = subscribeToConversationRealtime(supabase, {
      workspaceId: activeWorkspace.id,
      channelId: activeTarget.type === 'channel' ? activeTarget.id : undefined,
      conversationId: activeTarget.type === 'dm' ? activeTarget.id : undefined,
      onStatusChange: setRealtimeStatus,
      onMessageInsert: (incoming) => {
        setMessages((prev) => {
          if (prev.some((m) => m.id === incoming.id)) return prev
          const isMe = incoming.senderId === user?.id
          const label = isMe ? 'You' : getMemberLabel(incoming.senderId)
          return [
            ...prev,
            {
              id: incoming.id,
              parentMessageId: incoming.parentMessageId ?? null,
              senderId: incoming.senderId,
              senderName: label,
              senderInitials: isMe ? 'ME' : label.slice(0, 2).toUpperCase(),
              content: incoming.content,
              isEdited: incoming.isEdited,
              timestamp: new Date(incoming.createdAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              }),
              attachments: [],
            },
          ]
        })
      },
      onMessageUpdate: (updated) => {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === updated.id
              ? { ...m, content: updated.content, isEdited: updated.isEdited }
              : m
          )
        )
      },
      onMessageDelete: (deletedId) => {
        setMessages((prev) =>
          prev.filter((m) => m.id !== deletedId && m.parentMessageId !== deletedId)
        )
        setActiveThreadId((prev) => (prev === deletedId ? null : prev))
      },
      onReactionChange: () => {
        // Reaction counts are reconciled on next fetch or local toggle
      },
    })

    return () => {
      unsubscribe()
    }
  }, [activeTarget?.type, activeTarget?.id, activeWorkspace?.id, isConfigured, user?.id])

  const handleCreateChannel = async (e: FormEvent) => {
    e.preventDefault()
    if (creatingChannel) return
    setChannelFormError(null)

    if (!newChannelName.trim()) {
      setChannelFormError('Channel name is required.')
      return
    }
    if (!supabase || !isConfigured || !activeWorkspace || !user) {
      setChannelFormError('You must be signed in with an active workspace to create a channel.')
      return
    }

    setCreatingChannel(true)
    const { data, error: createErr } = await createWorkspaceChannel(supabase, {
      workspaceId: activeWorkspace.id,
      userId: user.id,
      name: newChannelName,
      description: newChannelDesc,
    })
    setCreatingChannel(false)

    if (createErr) {
      setChannelFormError(createErr)
      return
    }
    if (data) {
      setChannels((prev) => [...prev, data])
      setActiveTarget({ type: 'channel', id: data.id })
      setNewChannelName('')
      setNewChannelDesc('')
      setShowCreateModal(false)
    }
  }

  const handleStartDm = async (otherUserId: string) => {
    if (startingDm || !supabase || !isConfigured || !activeWorkspace) return
    setDmError(null)
    setStartingDm(true)

    const { conversationId, error: dmErr } = await startDirectConversation(
      supabase,
      activeWorkspace.id,
      otherUserId
    )
    setStartingDm(false)

    if (dmErr || !conversationId) {
      setDmError(dmErr ?? 'Failed to start conversation.')
      return
    }

    setConversations((prev) => {
      if (prev.some((c) => c.id === conversationId)) return prev
      return [{ id: conversationId, workspaceId: activeWorkspace.id, otherUserId }, ...prev]
    })
    setActiveTarget({ type: 'dm', id: conversationId })
    setShowDmModal(false)
    setDmSearch('')
  }

  const submitMessage = async () => {
    if (sending || !activeTarget) return
    const clean = draft.trim()
    if (!clean) {
      setError('Message cannot be empty.')
      return
    }
    setError(null)

    if (!supabase || !isConfigured || !activeWorkspace || !user) {
      setError('Connect Supabase and sign in to send persisted messages.')
      return
    }

    setSending(true)
    if (expiryHours !== null) {
      const { data, error: sendErr } = await sendTemporaryMessage(supabase, {
        workspaceId: activeWorkspace.id,
        senderId: user.id,
        channelId: activeTarget.type === 'channel' ? activeTarget.id : undefined,
        conversationId: activeTarget.type === 'dm' ? activeTarget.id : undefined,
        content: clean,
        expiresInHours: expiryHours,
      })
      setSending(false)
      if (sendErr) {
        setError(sendErr)
        return
      }
      if (data) {
        let uploadedAttachment: MessageAttachmentItem | null = null
        if (selectedFile) {
          const { data: attData, error: attErr } = await uploadMessageAttachment(supabase, {
            workspaceId: activeWorkspace.id,
            messageId: data.id,
            file: selectedFile,
          })
          if (attErr) setError(attErr)
          else uploadedAttachment = attData
        }
        setMessages((prev) => [
          ...prev,
          {
            id: data.id,
            parentMessageId: null,
            senderId: data.senderId,
            senderName: 'You',
            senderInitials: 'ME',
            content: data.content,
            timestamp: new Date(data.createdAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            }),
            attachments: uploadedAttachment ? [uploadedAttachment] : [],
          },
        ])
        setDraft('')
        setSelectedFile(null)
        setExpiryHours(null)
      }
    } else if (activeTarget.type === 'channel') {
      const { data, error: sendErr } = await sendChannelMessage(supabase, {
        workspaceId: activeWorkspace.id,
        channelId: activeTarget.id,
        senderId: user.id,
        content: clean,
      })
      setSending(false)
      if (sendErr) {
        setError(sendErr)
        return
      }
      if (data) {
        let uploadedAttachment: MessageAttachmentItem | null = null
        if (selectedFile) {
          const { data: attData, error: attErr } = await uploadMessageAttachment(supabase, {
            workspaceId: activeWorkspace.id,
            messageId: data.id,
            file: selectedFile,
          })
          if (attErr) setError(attErr)
          else uploadedAttachment = attData
        }
        setMessages((prev) => [
          ...prev,
          {
            id: data.id,
            parentMessageId: null,
            senderId: data.senderId,
            senderName: 'You',
            senderInitials: 'ME',
            content: data.content,
            timestamp: new Date(data.createdAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            }),
            attachments: uploadedAttachment ? [uploadedAttachment] : [],
          },
        ])
        setDraft('')
        setSelectedFile(null)
      }
    } else {
      const { error: sendErr } = await sendDirectMessage(supabase, {
        workspaceId: activeWorkspace.id,
        conversationId: activeTarget.id,
        senderId: user.id,
        content: clean,
      })
      setSending(false)
      if (sendErr) {
        setError(sendErr)
        return
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `local-${Date.now()}`,
          parentMessageId: null,
          senderId: user.id,
          senderName: 'You',
          senderInitials: 'ME',
          content: clean,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ])
      setDraft('')
    }
  }

  const handleToggleReaction = async (msgId: string, emoji: string) => {
    if (!supabase || !isConfigured || !user) return
    const targetMsg = messages.find((m) => m.id === msgId)
    const current = targetMsg?.reactions?.[emoji] ?? { count: 0, reactedByMe: false }

    const { error: reactErr } = await toggleMessageReaction(supabase, {
      messageId: msgId,
      userId: user.id,
      emoji,
      hasReacted: current.reactedByMe,
    })
    if (reactErr) {
      setError(reactErr)
      return
    }

    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId) return m
        const nextCount = current.reactedByMe ? Math.max(0, current.count - 1) : current.count + 1
        const nextReactions = { ...(m.reactions ?? {}) }
        if (nextCount === 0) delete nextReactions[emoji]
        else nextReactions[emoji] = { count: nextCount, reactedByMe: !current.reactedByMe }
        return { ...m, reactions: nextReactions }
      })
    )
    setPickerMessageId(null)
  }

  const handleDownloadAttachment = async (filePath: string) => {
    if (!supabase || !isConfigured) return
    const { url, error: urlErr } = await getAttachmentSignedUrl(supabase, filePath)
    if (urlErr || !url) {
      setError(urlErr ?? 'Failed to open attachment.')
      return
    }
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  const handleSaveEdit = async (msgId: string) => {
    if (savingEdit || !supabase || !isConfigured || !user) return
    const clean = editDraft.trim()
    if (!clean) {
      setError('Message content cannot be empty.')
      return
    }
    setError(null)
    setSavingEdit(true)
    const { error: updErr } = await updateOwnMessage(supabase, {
      messageId: msgId,
      senderId: user.id,
      content: clean,
    })
    setSavingEdit(false)
    if (updErr) {
      setError(updErr)
      return
    }
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, content: clean, isEdited: true } : m))
    )
    setEditingId(null)
    setEditDraft('')
  }

  const handleConfirmDelete = async () => {
    if (deleting || !deleteTargetId || !supabase || !isConfigured || !user) return
    const target = messages.find((m) => m.id === deleteTargetId)
    const attachmentPaths = (target?.attachments ?? []).map((a) => a.filePath)

    setError(null)
    setDeleting(true)
    const { error: delErr } = await deleteOwnMessage(supabase, {
      messageId: deleteTargetId,
      senderId: user.id,
      attachmentPaths,
    })
    setDeleting(false)

    if (delErr) {
      setError(delErr)
      return
    }

    setMessages((prev) =>
      prev.filter((m) => m.id !== deleteTargetId && m.parentMessageId !== deleteTargetId)
    )
    if (activeThreadId === deleteTargetId) {
      setActiveThreadId(null)
    }
    setDeleteTargetId(null)
  }

  const handleComposerKeyDown = (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submitMessage()
    }
  }

  const submitReply = async () => {
    if (sendingReply || !activeTarget || !activeThreadId) return
    const clean = threadDraft.trim()
    if (!clean) {
      setThreadError('Reply cannot be empty.')
      return
    }
    setThreadError(null)

    if (!supabase || !isConfigured || !activeWorkspace || !user) {
      setThreadError('Connect Supabase and sign in to send replies.')
      return
    }

    setSendingReply(true)
    const { data, error: replyErr } = await sendThreadReply(supabase, {
      workspaceId: activeWorkspace.id,
      channelId: activeTarget.type === 'channel' ? activeTarget.id : null,
      conversationId: activeTarget.type === 'dm' ? activeTarget.id : null,
      parentMessageId: activeThreadId,
      senderId: user.id,
      content: clean,
    })
    setSendingReply(false)

    if (replyErr) {
      setThreadError(replyErr)
      return
    }
    if (data) {
      setMessages((prev) => [
        ...prev,
        {
          id: data.id,
          parentMessageId: data.parentMessageId,
          senderId: data.senderId,
          senderName: 'You',
          senderInitials: 'ME',
          content: data.content,
          timestamp: new Date(data.createdAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ])
      setThreadDraft('')
    }
  }

  const topLevelMessages = messages.filter((m) => !m.parentMessageId)
  const threadParent = messages.find((m) => m.id === activeThreadId) ?? null
  const threadReplies = messages.filter((m) => m.parentMessageId === activeThreadId)
  const replyCounts = messages.reduce<Record<string, number>>((acc, m) => {
    if (m.parentMessageId) acc[m.parentMessageId] = (acc[m.parentMessageId] ?? 0) + 1
    return acc
  }, {})

  const eligibleMembers = members.filter(
    (m) =>
      m.userId !== user?.id &&
      (m.fullName.toLowerCase().includes(dmSearch.trim().toLowerCase()) ||
        m.email.toLowerCase().includes(dmSearch.trim().toLowerCase()))
  )

  return (
    <div className="mx-auto flex h-[calc(100vh-7.5rem)] max-w-6xl overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-xs">
      {/* Sidebar: Channels + Direct Messages */}
      {sidebarOpen && (
        <aside className="w-60 shrink-0 border-r border-slate-200/80 bg-slate-50/60 p-3 flex flex-col gap-4 overflow-y-auto">
          {/* Channels Section */}
          <div>
            <div className="flex items-center justify-between px-2 pb-2">
              <span className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                Channels
              </span>
              <button
                type="button"
                onClick={() => {
                  setChannelFormError(null)
                  setNewChannelName('')
                  setNewChannelDesc('')
                  setShowCreateModal(true)
                }}
                className="rounded p-1 text-slate-500 hover:bg-slate-200/70"
                aria-label="Create channel"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            {loadingSidebar ? (
              <div className="flex items-center gap-2 px-2 py-2 text-xs text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-600" />
                Loading...
              </div>
            ) : (
              <div className="space-y-1">
                {channels.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setActiveTarget({ type: 'channel', id: ch.id })}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm transition-colors',
                      activeTarget?.type === 'channel' && activeTarget.id === ch.id
                        ? 'bg-teal-50 font-medium text-teal-800'
                        : 'text-slate-600 hover:bg-slate-100'
                    )}
                  >
                    {ch.isPrivate ? (
                      <Lock className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <Hash className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span className="truncate">{ch.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Direct Messages Section */}
          <div>
            <div className="flex items-center justify-between px-2 pb-2">
              <span className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                Direct Messages
              </span>
              <button
                type="button"
                onClick={() => {
                  setDmError(null)
                  setDmSearch('')
                  setShowDmModal(true)
                }}
                className="rounded p-1 text-slate-500 hover:bg-slate-200/70"
                aria-label="New direct message"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="space-y-1">
              {conversations.length === 0 ? (
                <p className="px-2.5 text-xs text-slate-400">No direct messages yet</p>
              ) : (
                conversations.map((conv) => (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setActiveTarget({ type: 'dm', id: conv.id })}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm transition-colors',
                      activeTarget?.type === 'dm' && activeTarget.id === conv.id
                        ? 'bg-teal-50 font-medium text-teal-800'
                        : 'text-slate-600 hover:bg-slate-100'
                    )}
                  >
                    <User className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{getMemberLabel(conv.otherUserId)}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </aside>
      )}

      {/* Main Message Area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((p) => !p)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label={sidebarOpen ? 'Collapse channels' : 'Expand channels'}
            >
              {sidebarOpen ? (
                <PanelLeftClose className="h-4 w-4" />
              ) : (
                <PanelLeftOpen className="h-4 w-4" />
              )}
            </button>
            <div className="min-w-0">
              <h2 className="flex items-center gap-1.5 text-base font-semibold text-slate-900 truncate">
                {activeChannel ? (
                  <>
                    <Hash className="h-4 w-4 shrink-0 text-slate-400" />
                    <span className="truncate">{activeChannel.name}</span>
                  </>
                ) : activeDm ? (
                  <>
                    <MessageSquare className="h-4 w-4 shrink-0 text-teal-600" />
                    <span className="truncate">{getMemberLabel(activeDm.otherUserId)}</span>
                  </>
                ) : (
                  'Select a channel or conversation'
                )}
              </h2>
              {activeChannel?.description && (
                <p className="truncate text-xs text-slate-500">{activeChannel.description}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!activeTarget || !isConfigured}
              onClick={() => setShowFiles((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Files
            </button>
            {!isConfigured && (
              <span className="text-[11px] text-slate-400">Available after sign in.</span>
            )}
            {realtimeStatus !== 'idle' && (
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                  realtimeStatus === 'connected'
                    ? 'bg-teal-50 text-teal-700'
                    : 'bg-amber-50 text-amber-700'
                )}
              >
                <span
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    realtimeStatus === 'connected' ? 'bg-teal-500' : 'bg-amber-500 animate-pulse'
                  )}
                />
                {realtimeStatus === 'connected' ? 'Connected' : 'Reconnecting'}
              </span>
            )}
          </div>
        </div>
        {showFiles && isConfigured && activeWorkspace && activeTarget && (
          <ConversationAttachments
            client={supabase}
            workspaceId={activeWorkspace.id}
            channelId={activeTarget.type === 'channel' ? activeTarget.id : undefined}
            conversationId={activeTarget.type === 'dm' ? activeTarget.id : undefined}
          />
        )}

        {error && (
          <div className="mx-5 mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {loadingMessages ? (
            <div className="flex h-full items-center justify-center text-sm text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-teal-600" />
              Loading messages...
            </div>
          ) : !activeTarget ? (
            channels.length === 0 && activeWorkspace && isConfigured ? (
              <StarterKitEmptyState
                onApply={runStarterKit}
                applying={applyingStarterKit}
                error={starterKitError}
              />
            ) : (
              <EmptyState
                icon={Hash}
                title="No conversation selected"
                description="Create a channel or start a direct message to collaborate with your team."
                actionLabel="Create Channel"
                onAction={() => setShowCreateModal(true)}
              />
            )
          ) : topLevelMessages.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title="No messages yet"
              description="Send the first message below to start the conversation."
            />
          ) : (
            topLevelMessages.map((msg) => {
              const count = replyCounts[msg.id] ?? 0
              const isThreadOpen = activeThreadId === msg.id
              return (
                <div
                  key={msg.id}
                  data-message-id={msg.id}
                  className={cn(
                    'group flex items-start justify-between gap-3 rounded-lg p-2 transition-colors hover:bg-slate-50',
                    isThreadOpen && 'bg-teal-50/60 ring-1 ring-teal-200',
                    highlightedMessageId === msg.id && 'bg-amber-50 ring-2 ring-amber-300'
                  )}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
                      {msg.senderInitials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{msg.senderName}</span>
                        <span className="text-xs text-slate-400">{msg.timestamp}</span>
                        {msg.isEdited && (
                          <span className="text-[11px] text-slate-400">(edited)</span>
                        )}
                      </div>
                      {editingId === msg.id ? (
                        <div className="mt-1.5 flex items-center gap-2">
                          <Input
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            disabled={savingEdit}
                            aria-label="Edit message input"
                            className="h-8 text-sm"
                          />
                          <Button
                            size="sm"
                            disabled={savingEdit}
                            onClick={() => handleSaveEdit(msg.id)}
                          >
                            {savingEdit ? 'Saving...' : 'Save'}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={savingEdit}
                            onClick={() => setEditingId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700 leading-relaxed">
                          {msg.content}
                        </p>
                      )}
                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {msg.attachments.map((att) => (
                            <button
                              key={att.id}
                              type="button"
                              onClick={() => handleDownloadAttachment(att.filePath)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-100"
                            >
                              <FileText className="h-3.5 w-3.5 text-teal-600" />
                              <span className="font-medium">{att.fileName}</span>
                              <span className="text-slate-400">
                                ({Math.max(1, Math.round(att.sizeBytes / 1024))} KB)
                              </span>
                              <Download className="h-3 w-3 text-slate-400" />
                            </button>
                          ))}
                        </div>
                      )}
                      {msg.reactions && Object.keys(msg.reactions).length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {Object.entries(msg.reactions).map(([emoji, info]) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => handleToggleReaction(msg.id, emoji)}
                              className={cn(
                                'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition-colors',
                                info.reactedByMe
                                  ? 'border-teal-300 bg-teal-50 text-teal-800'
                                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                              )}
                            >
                              <span>{emoji}</span>
                              <span>{info.count}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {msg.linkedTaskIds && msg.linkedTaskIds.length > 0 && (
                        <Link
                          to="/app/tasks"
                          className="mt-1.5 mr-2 inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-700 hover:underline"
                        >
                          <CheckSquare className="h-3 w-3" />
                          Linked to Task
                        </Link>
                      )}
                      {count > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setThreadError(null)
                            setActiveThreadId(msg.id)
                          }}
                          className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline"
                        >
                          <MessageSquareReply className="h-3.5 w-3.5" />
                          {count} {count === 1 ? 'reply' : 'replies'}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="relative flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                    <button
                      type="button"
                      onClick={() =>
                        setPickerMessageId((p) => (p === msg.id ? null : msg.id))
                      }
                      className="rounded p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                      aria-label="Add reaction"
                      title="Add reaction"
                    >
                      <Smile className="h-4 w-4" />
                    </button>
                    {pickerMessageId === msg.id && (
                      <div className="absolute right-8 top-0 z-20 flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-md">
                        {REACTION_EMOJIS.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => handleToggleReaction(msg.id, emoji)}
                            className="rounded p-1 text-sm hover:bg-slate-100"
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setThreadError(null)
                        setActiveThreadId(msg.id)
                      }}
                      className="rounded p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                      aria-label="Reply in thread"
                      title="Reply in thread"
                    >
                      <MessageSquareReply className="h-4 w-4" />
                    </button>
                    {(!msg.linkedTaskIds || msg.linkedTaskIds.length === 0) && (
                      <button
                        type="button"
                        onClick={() => setConvertMsg({ id: msg.id, content: msg.content })}
                        className="rounded p-1.5 text-slate-400 hover:bg-teal-50 hover:text-teal-700"
                        aria-label="Convert to task"
                        title="Convert to task"
                      >
                        <CheckSquare className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {msg.senderId === user?.id && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(msg.id)
                            setEditDraft(msg.content)
                          }}
                          className="rounded p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                          aria-label="Edit message"
                          title="Edit message"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTargetId(msg.id)}
                          className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          aria-label="Delete message"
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

        {/* Message Composer */}
        <div className="border-t border-slate-100 p-3 space-y-2">
          {selectedFile && (
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700">
              <span className="truncate">
                {selectedFile.name} ({Math.max(1, Math.round(selectedFile.size / 1024))} KB)
              </span>
              <button
                type="button"
                onClick={() => setSelectedFile(null)}
                className="ml-2 text-slate-400 hover:text-slate-700"
                aria-label="Remove attachment"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              submitMessage()
            }}
            className="flex items-end gap-2"
          >
            <label
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
              title="Attach file"
              aria-label="Attach file"
            >
              <Paperclip className="h-4 w-4" />
              <input
                type="file"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (!file) return
                  const err = validateAttachmentFile(file)
                  if (err) {
                    setError(err)
                    return
                  }
                  setError(null)
                  setSelectedFile(file)
                }}
              />
            </label>
            <textarea
            rows={1}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleComposerKeyDown}
            disabled={!activeTarget || sending}
            placeholder={
              activeChannel
                ? `Message #${activeChannel.name}... (Enter to send)`
                : activeDm
                ? `Message ${getMemberLabel(activeDm.otherUserId)}...`
                : 'Select a channel or DM...'
            }
            aria-label="Message input"
            className="flex-1 resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 disabled:opacity-50"
          />
          <TemporaryMessageControl
            value={expiryHours}
            onChange={setExpiryHours}
            disabled={!isConfigured || !activeTarget}
          />
          <Button
            type="submit"
            size="icon"
            disabled={!activeTarget || sending}
            aria-label="Send message"
          >
            <Send className="h-4 w-4" />
          </Button>
          </form>
          {selectedFile && (
            <p className="mt-1.5 text-[11px] text-amber-700 dark:text-amber-400">
              Do not upload ID documents or bank details unless needed.
            </p>
          )}
        </div>
      </div>

      {/* Create Channel Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-channel-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 id="create-channel-title" className="text-base font-semibold text-slate-900">
                Create Channel
              </h2>
              <button
                type="button"
                onClick={() => !creatingChannel && setShowCreateModal(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
                aria-label="Close dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateChannel} noValidate className="mt-4 space-y-4">
              {channelFormError && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{channelFormError}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="channel-name-input" className="text-xs font-medium text-slate-700">
                  Channel Name *
                </label>
                <Input
                  id="channel-name-input"
                  autoFocus
                  value={newChannelName}
                  onChange={(e) => setNewChannelName(e.target.value)}
                  placeholder="e.g. product-launch"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="channel-desc-input" className="text-xs font-medium text-slate-700">
                  Description (optional)
                </label>
                <Input
                  id="channel-desc-input"
                  value={newChannelDesc}
                  onChange={(e) => setNewChannelDesc(e.target.value)}
                  placeholder="What is this channel about?"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={creatingChannel}
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={creatingChannel}>
                  {creatingChannel ? 'Creating...' : 'Create Channel'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Direct Message Modal */}
      {showDmModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-dm-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 id="new-dm-title" className="text-base font-semibold text-slate-900">
                New Direct Message
              </h2>
              <button
                type="button"
                onClick={() => !startingDm && setShowDmModal(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
                aria-label="Close dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {dmError && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{dmError}</span>
                </div>
              )}

              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  autoFocus
                  value={dmSearch}
                  onChange={(e) => setDmSearch(e.target.value)}
                  placeholder="Search workspace members..."
                  className="pl-9"
                />
              </div>

              <div className="max-h-60 space-y-1 overflow-y-auto">
                {eligibleMembers.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">
                    No other workspace members found.
                  </p>
                ) : (
                  eligibleMembers.map((m) => (
                    <button
                      key={m.userId}
                      type="button"
                      disabled={startingDm}
                      onClick={() => handleStartDm(m.userId)}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-50 disabled:opacity-50"
                    >
                      <div>
                        <p className="font-medium text-slate-900">{m.fullName}</p>
                        <p className="text-xs text-slate-500">{m.email}</p>
                      </div>
                      <span className="text-xs font-medium text-teal-600">Message</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Thread Panel (Desktop side panel, Mobile full-width overlay) */}
      {threadParent && (
        <aside
          aria-label="Thread panel"
          className="fixed inset-0 z-40 flex flex-col bg-white p-4 md:static md:z-auto md:w-80 md:shrink-0 md:border-l md:border-slate-200/80 md:bg-slate-50/40"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-sm font-semibold text-slate-900">Thread</h3>
            <button
              type="button"
              onClick={() => setActiveThreadId(null)}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-200/70"
              aria-label="Close thread"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-900">{threadParent.senderName}</span>
              <span className="text-slate-400">{threadParent.timestamp}</span>
            </div>
            <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{threadParent.content}</p>
          </div>

          <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto">
            {threadReplies.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-400">No replies yet.</p>
            ) : (
              threadReplies.map((reply) => (
                <div key={reply.id} className="rounded-lg border border-slate-100 bg-white p-2.5">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-900">{reply.senderName}</span>
                    <span className="text-slate-400">{reply.timestamp}</span>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-xs text-slate-700">{reply.content}</p>
                </div>
              ))
            )}
          </div>

          {threadError && (
            <div className="mt-2 flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{threadError}</span>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault()
              submitReply()
            }}
            className="mt-3 flex items-end gap-2 border-t border-slate-200 pt-3"
          >
            <textarea
              rows={1}
              value={threadDraft}
              onChange={(e) => setThreadDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  submitReply()
                }
              }}
              disabled={sendingReply}
              placeholder="Reply in thread..."
              aria-label="Thread reply input"
              className="flex-1 resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 disabled:opacity-50"
            />
            <Button type="submit" size="icon" disabled={sendingReply} aria-label="Send reply">
              <Send className="h-3.5 w-3.5" />
            </Button>
          </form>
        </aside>
      )}
      {/* Delete Message Confirmation Dialog */}
      {deleteTargetId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-msg-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <h2 id="delete-msg-title" className="text-base font-semibold text-slate-900">
              Delete Message
            </h2>
            <p className="mt-2 text-xs text-slate-600">
              Are you sure you want to delete this message? This action cannot be undone.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={deleting}
                onClick={() => setDeleteTargetId(null)}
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
      {convertMsg && (
        <ConvertMessageToTaskModal
          messageId={convertMsg.id}
          messageContent={convertMsg.content}
          onClose={() => setConvertMsg(null)}
          onSuccess={(taskId) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === convertMsg.id
                  ? { ...m, linkedTaskIds: Array.from(new Set([...(m.linkedTaskIds ?? []), taskId])) }
                  : m
              )
            )
            setConvertMsg(null)
          }}
        />
      )}
    </div>
  )
}
