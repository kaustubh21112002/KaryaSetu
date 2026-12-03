import React, { useEffect, useState } from 'react'
import { View, Text, FlatList, StyleSheet } from 'react-native'
import { useMobileAuth } from '../context/MobileAuthContext'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

interface PageRow {
  id: string
  title: string
  collection: string
  updated_at: string
}

export function KnowledgeScreen() {
  const { activeWorkspace } = useMobileAuth()
  const [pages, setPages] = useState<PageRow[]>([])

  useEffect(() => {
    if (!supabase || !isSupabaseConfigured || !activeWorkspace) {
      setPages([
        { id: '1', title: 'Q4 Product Launch Playbook', collection: 'Product', updated_at: '2 hours ago' },
        { id: '2', title: 'API Security & RBAC Guidelines', collection: 'Engineering', updated_at: 'Yesterday' },
      ])
      return
    }
    supabase
      .from('pages')
      .select('id, title, collection, updated_at')
      .eq('workspace_id', activeWorkspace.id)
      .order('updated_at', { ascending: false })
      .then(({ data }) => {
        if (data) setPages(data as PageRow[])
      })
  }, [activeWorkspace?.id])

  return (
    <View style={styles.container}>
      <FlatList
        data={pages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.meta}>
              {item.collection} · {item.updated_at}
            </Text>
          </View>
        )}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  list: { padding: 16, gap: 10 },
  card: { backgroundColor: '#ffffff', padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', gap: 4 },
  title: { fontSize: 15, fontWeight: '600', color: '#0f172a' },
  meta: { fontSize: 12, color: '#64748b' },
})
