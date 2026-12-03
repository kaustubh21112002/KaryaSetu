import { Link } from 'react-router-dom'
import { Activity, BookOpen, MessageSquare } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import type { ActivityItem, DocumentPage, Message } from '@/types'

interface SecondaryFeedsProps {
  messages: Message[]
  docs: DocumentPage[]
  activity: ActivityItem[]
}

export function SecondaryFeeds({ messages, docs, activity }: SecondaryFeedsProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {/* Recent Messages */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-teal-600" />
              Recent Messages
            </CardTitle>
            <CardDescription>Key team conversations</CardDescription>
          </div>
          <Link to="/app/chat" className="text-xs font-medium text-teal-700 hover:underline">
            Open
          </Link>
        </CardHeader>
        <CardContent className="space-y-3">
          {messages.map((msg) => (
            <div key={msg.id} className="rounded-lg border border-slate-100 p-2.5 hover:bg-slate-50">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900">{msg.senderName}</span>
                <span className="text-slate-400">{msg.timestamp}</span>
              </div>
              <p className="mt-1 line-clamp-2 text-xs text-slate-600">{msg.content}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Recently Edited Documents */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-blue-600" />
              Recent Documents
            </CardTitle>
            <CardDescription>Recently edited knowledge</CardDescription>
          </div>
          <Link to="/app/knowledge" className="text-xs font-medium text-teal-700 hover:underline">
            Browse
          </Link>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {docs.map((doc) => (
            <Link
              key={doc.id}
              to="/app/knowledge"
              className="flex items-center justify-between rounded-lg border border-slate-100 p-2.5 transition-colors hover:bg-slate-50"
            >
              <div className="min-w-0 pr-2">
                <p className="truncate text-xs font-semibold text-slate-900">{doc.title}</p>
                <p className="text-[11px] text-slate-500">
                  {doc.updatedAt} · {doc.updatedBy}
                </p>
              </div>
              <Badge variant="blue" className="shrink-0">
                {doc.category}
              </Badge>
            </Link>
          ))}
        </CardContent>
      </Card>

      {/* Workspace Activity */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-slate-700" />
            Workspace Activity
          </CardTitle>
          <CardDescription>Latest events (Sample)</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {activity.map((item) => (
            <div key={item.id} className="border-b border-slate-100 pb-2 last:border-b-0 last:pb-0">
              <p className="text-xs text-slate-700">
                <span className="font-semibold text-slate-900">{item.actor}</span> {item.action}{' '}
                <span className="font-medium text-teal-700">{item.target}</span>
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">{item.timestamp}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
