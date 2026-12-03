import React, { useEffect, useState } from 'react'
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native'
import { useMobileAuth } from '../context/MobileAuthContext'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

interface ProjectRow {
  id: string
  name: string
  status: string
  progress: number
}

export function HomeScreen() {
  const { workspaces, activeWorkspace, selectWorkspace, signOut } = useMobileAuth()
  const [projects, setProjects] = useState<ProjectRow[]>([])

  useEffect(() => {
    if (!supabase || !isSupabaseConfigured || !activeWorkspace) {
      setProjects([
        { id: '1', name: 'Merchant Dashboard v2', status: 'On Track', progress: 72 },
        { id: '2', name: 'ERP & Tally Connector', status: 'At Risk', progress: 45 },
      ])
      return
    }
    supabase
      .from('projects')
      .select('id, name, status, progress')
      .eq('workspace_id', activeWorkspace.id)
      .then(({ data }) => {
        if (data) setProjects(data as ProjectRow[])
      })
  }, [activeWorkspace?.id])

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>{activeWorkspace?.name ?? 'Workspace'}</Text>
          <Text style={styles.caption}>Role: {activeWorkspace?.role ?? 'member'}</Text>
        </View>
        <TouchableOpacity onPress={signOut} style={styles.signOutBtn}>
          <Text style={styles.signOutText}>Sign out</Text>
        </TouchableOpacity>
      </View>

      {workspaces.length > 1 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Switch Workspace</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {workspaces.map((ws) => (
              <TouchableOpacity
                key={ws.id}
                onPress={() => selectWorkspace(ws.id)}
                style={[styles.pill, ws.id === activeWorkspace?.id && styles.pillActive]}
              >
                <Text style={[styles.pillText, ws.id === activeWorkspace?.id && styles.pillTextActive]}>
                  {ws.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Project Overview</Text>
        {projects.map((p) => (
          <View key={p.id} style={styles.card}>
            <View style={styles.cardRow}>
              <Text style={styles.cardTitle}>{p.name}</Text>
              <Text style={styles.badge}>{p.status}</Text>
            </View>
            <View style={styles.progressBg}>
              <View style={[styles.progressFill, { width: `${p.progress}%` }]} />
            </View>
            <Text style={styles.caption}>{p.progress}% complete</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, gap: 20 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '700', color: '#0f172a' },
  caption: { fontSize: 12, color: '#64748b', marginTop: 2 },
  signOutBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: '#fee2e2' },
  signOutText: { color: '#dc2626', fontSize: 12, fontWeight: '600' },
  section: { gap: 10 },
  sectionTitle: { fontSize: 14, fontWeight: '600', color: '#0f172a' },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginRight: 8,
  },
  pillActive: { backgroundColor: '#0d9488', borderColor: '#0d9488' },
  pillText: { fontSize: 13, color: '#334155', fontWeight: '500' },
  pillTextActive: { color: '#ffffff' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
  },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 15, fontWeight: '600', color: '#0f172a' },
  badge: { fontSize: 11, fontWeight: '600', color: '#0d9488', backgroundColor: '#f0fdfa', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  progressBg: { height: 6, backgroundColor: '#f1f5f9', borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#0d9488' },
})
