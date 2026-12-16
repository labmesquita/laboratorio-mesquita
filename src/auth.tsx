import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { supabase } from './supabase'

export type Role = 'dentist' | 'lab' | 'admin'
export type Profile = { id: string; role: Role; name: string | null; clinic: string | null; cro: string | null; phone: string | null }
type Ctx = { session: any; profile: Profile | null; loading: boolean; signOut: () => Promise<void> }

const AuthCtx = createContext<Ctx>({ session: null, profile: null, loading: true, signOut: async () => {} })
export const useAuth = () => useContext(AuthCtx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<any>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  async function loadProfile(uid?: string) {
    if (!uid) return setProfile(null)
    let { data } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle()
    if (!data) {
      // usuário antigo sem perfil: cria um perfil de dentista
      await supabase.from('profiles').insert({ id: uid })
      ;({ data } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle())
    }
    setProfile(data as Profile | null)
  }

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session)
      await loadProfile(data.session?.user.id)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s)
      setTimeout(() => loadProfile(s?.user.id), 0)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  const signOut = async () => {
    await supabase.auth.signOut()
  }
  return <AuthCtx.Provider value={{ session, profile, loading, signOut }}>{children}</AuthCtx.Provider>
}

export function Guard({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { session, profile, loading } = useAuth()
  if (loading) return <p className="wrap page muted">Carregando…</p>
  if (!session) return <Navigate to="/entrar" replace />
  if (!profile) return <p className="wrap page muted">Carregando seu perfil…</p>
  if (!roles.includes(profile.role)) return <Navigate to="/portal" replace />
  return <>{children}</>
}
