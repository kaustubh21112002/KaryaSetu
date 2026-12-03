import React from 'react'
import { NavigationContainer } from '@react-navigation/native'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { Ionicons } from '@expo/vector-icons'
import { MobileAuthProvider, useMobileAuth } from './src/context/MobileAuthContext'
import { isSupabaseConfigured } from './src/lib/supabase'
import { LoginScreen } from './src/screens/LoginScreen'
import { HomeScreen } from './src/screens/HomeScreen'
import { ChatScreen } from './src/screens/ChatScreen'
import { TasksScreen } from './src/screens/TasksScreen'
import { KnowledgeScreen } from './src/screens/KnowledgeScreen'

const Tab = createBottomTabNavigator()

function MainNavigator() {
  const { user, loading } = useMobileAuth()

  if (loading) return null
  if (isSupabaseConfigured && !user) return <LoginScreen />

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarActiveTintColor: '#0d9488',
        tabBarInactiveTintColor: '#64748b',
        headerStyle: { backgroundColor: '#ffffff' },
        headerTitleStyle: { color: '#0f172a', fontWeight: '700' },
        tabBarIcon: ({ color, size }) => {
          const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
            Home: 'home-outline',
            Chat: 'chatbubble-ellipses-outline',
            Tasks: 'checkbox-outline',
            Knowledge: 'book-outline',
          }
          return <Ionicons name={icons[route.name] ?? 'ellipse-outline'} size={size} color={color} />
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Chat" component={ChatScreen} />
      <Tab.Screen name="Tasks" component={TasksScreen} />
      <Tab.Screen name="Knowledge" component={KnowledgeScreen} />
    </Tab.Navigator>
  )
}

export default function App() {
  return (
    <MobileAuthProvider>
      <NavigationContainer>
        <MainNavigator />
      </NavigationContainer>
    </MobileAuthProvider>
  )
}
