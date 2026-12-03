import React, { useEffect, useState } from 'react'
import { View, Text, FlatList, TextInput, TouchableOpacity, StyleSheet } from 'react-native'
import { useMobileAuth } from '../context/MobileAuthContext'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

interface MsgRow {
  id: string
  content: string
  created_at: string
}

export function ChatScreen() {
  const { user, activeWorkspace } = useMobileAuth()
  const [messages, setMessages] = useState<MsgRow[]>([])
  const [draft, setDraft] = useState('')

  useEffect(() => {
    if (!supabase || !isSupabaseConfigured || !activeWorkspace) {
      setMessages([
        { id: '1', content: 'Staging environment for Q4 release is live.', created_at: '09:42 AM' },
        { id: '2', content: 'Updated merchant onboarding contrast tokens.', created_at: '10:15 AM' },
      ])
      return
    }
    supabase
      .from('messages')
      .select('id, content, created_at')
      .eq('workspace_id', activeWorkspace.id)
      .order('created_at', { ascending: false })
      .limit(30)
      .then(({ data }) => {
        if (data) setMessages(data as MsgRow[])
      })
  }, [activeWorkspace?.id])

  const send = async () => {
    if (!draft.trim() || !supabase || !user || !activeWorkspace) return
    await supabase.from('messages').insert({
      workspace_id: activeWorkspace.id,
      sender_id: user.id,
      content: draft.trim(),
    })
    setDraft('')
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <View style={styles.msgCard}>
            <Text style={styles.msgText}>{item.content}</Text>
            <Text style={styles.msgTime}>{item.created_at}</Text>
          </View>
        )}
      />
      <View style={styles.composer}>
        <TextInput
          style={styles.input}
          placeholder="Message workspace..."
          value={draft}
          onChangeText={setDraft}
        />
        <TouchableOpacity style={styles.sendBtn} onPress={send}>
          <Text style={styles.sendText}>Send</Text>
        </TouchableOpacity>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  list: { padding: 16, gap: 10 },
  msgCard: { backgroundColor: '#ffffff', padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  msgText: { fontSize: 14, color: '#0f172a' },
  msgTime: { fontSize: 11, color: '#94a3b8', marginTop: 4 },
  composer: { flexDirection: 'row', padding: 12, backgroundColor: '#ffffff', borderTopWidth: 1, borderTopColor: '#e2e8f0', gap: 8 },
  input: { flex: 1, backgroundColor: '#f8fafc', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  sendBtn: { backgroundColor: '#0d9488', borderRadius: 8, paddingHorizontal: 16, justifyContent: 'center' },
  sendText: { color: '#ffffff', fontWeight: '600', fontSize: 14 },
})
