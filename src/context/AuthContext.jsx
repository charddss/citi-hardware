import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { getAuthApi } from '../services'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const api = useMemo(() => getAuthApi(), [])

  useEffect(() => {
    let active = true
    async function init() {
      try {
        const data = await api.getSession()
        if (!active) return
        setUser(data?.user ?? null)
        setProfile(data?.profile ?? null)
      } catch {
        /* treated as signed out */
      } finally {
        if (active) setLoading(false)
      }
    }
    init()
    const unsub = api.onAuthStateChange?.((sessionUser, sessionProfile) => {
      setUser(sessionUser)
      setProfile(sessionProfile)
    })
    return () => {
      active = false
      if (typeof unsub === 'function') unsub()
    }
  }, [api])

  const value = useMemo(
    () => ({
      user,
      profile,
      loading,
      role: profile?.role || null,
      isAdmin: profile?.role === 'admin' || profile?.role === 'staff',
      isAuthenticated: Boolean(user),
      api,
      async signIn(email, password) {
        const data = await api.signIn(email, password)
        setUser(data.user)
        setProfile(data.profile)
        return data
      },
      async signUp(payload) {
        const data = await api.signUp(payload)
        setUser(data.user)
        setProfile(data.profile)
        return data
      },
      async signOut() {
        await api.signOut()
        setUser(null)
        setProfile(null)
      },
      async updateProfile(patch) {
        const updated = await api.updateProfile(patch)
        setProfile(updated)
        return updated
      },
      async sendPasswordReset(email) {
        await api.sendPasswordReset(email)
      },
    }),
    [user, profile, loading, api],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
