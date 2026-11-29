/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useAuth } from '../../shared/auth/AuthContext'
import { getAccessToken } from '../../shared/auth/tokenStorage'
import { ChatStore } from './ChatStore'

const ChatContext = createContext<ChatStore | null>(null)
export function ChatProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() => new ChatStore())
  const { user, isLoggedIn } = useAuth()
  useEffect(() => {
    if (isLoggedIn && user?.verified && getAccessToken()) return store.start()
  }, [store, isLoggedIn, user?.verified])
  return <ChatContext.Provider value={store}>{children}</ChatContext.Provider>
}
export function useChat() {
  const store = useContext(ChatContext)
  if (!store) throw new Error('ChatProvider is required')
  const state = useSyncExternalStore(store.subscribe, store.snapshot)
  return { store, ...state }
}
