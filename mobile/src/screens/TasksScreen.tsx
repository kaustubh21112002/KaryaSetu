import React, { useEffect, useState } from 'react'
import { View, Text, FlatList, TouchableOpacity, Modal, StyleSheet } from 'react-native'
import { useMobileAuth } from '../context/MobileAuthContext'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

interface TaskRow {
  id: string
  title: string
  status: string
  priority: string
  due_date: string | null
}

export function TasksScreen() {
  const { activeWorkspace } = useMobileAuth()
  const [tasks, setTasks] = useState<TaskRow[]>([])
  const [selectedTask, setSelectedTask] = useState<TaskRow | null>(null)

  useEffect(() => {
    if (!supabase || !isSupabaseConfigured || !activeWorkspace) {
      setTasks([
        { id: '1', title: 'Verify GST invoice export schema', status: 'In Progress', priority: 'High', due_date: '2026-12-06' },
        { id: '2', title: 'Review merchant onboarding contrast tokens', status: 'Review', priority: 'Medium', due_date: '2026-12-05' },
      ])
      return
    }
    supabase
      .from('tasks')
      .select('id, title, status, priority, due_date')
      .eq('workspace_id', activeWorkspace.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) setTasks(data as TaskRow[])
      })
  }, [activeWorkspace?.id])

  return (
    <View style={styles.container}>
      <FlatList
        data={tasks}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.card} onPress={() => setSelectedTask(item)}>
            <Text style={styles.title}>{item.title}</Text>
            <View style={styles.row}>
              <Text style={styles.badge}>{item.priority}</Text>
              <Text style={styles.meta}>{item.status}</Text>
            </View>
          </TouchableOpacity>
        )}
      />

      <Modal visible={Boolean(selectedTask)} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{selectedTask?.title}</Text>
            <Text style={styles.meta}>Status: {selectedTask?.status}</Text>
            <Text style={styles.meta}>Priority: {selectedTask?.priority}</Text>
            <Text style={styles.meta}>Due: {selectedTask?.due_date ?? 'No deadline'}</Text>
            <TouchableOpacity style={styles.closeBtn} onPress={() => setSelectedTask(null)}>
              <Text style={styles.closeText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  list: { padding: 16, gap: 10 },
  card: { backgroundColor: '#ffffff', padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', gap: 8 },
  title: { fontSize: 15, fontWeight: '600', color: '#0f172a' },
  row: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  badge: { fontSize: 11, fontWeight: '600', color: '#0d9488', backgroundColor: '#f0fdfa', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  meta: { fontSize: 13, color: '#64748b' },
  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(15,23,42,0.4)' },
  modalCard: { backgroundColor: '#ffffff', padding: 20, borderTopLeftRadius: 20, borderTopRightRadius: 20, gap: 10 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#0f172a' },
  closeBtn: { backgroundColor: '#0f172a', borderRadius: 10, paddingVertical: 12, alignItems: 'center', marginTop: 8 },
  closeText: { color: '#ffffff', fontWeight: '600' },
})
