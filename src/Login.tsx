import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { PublicBar } from '../components'
import { configured, supabase } from '../supabase'

function humanize(m: string) {
  if (/invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos. Se acabou de criar a conta, confirme o e-mail primeiro.'
  if (/email not confirmed/i.test(m)) return 'Seu e-mail ainda não foi confirmado. Abra o link que enviamos para a sua caixa de entrada.'
  if (/already registered/i.test(m)) return 'Este e-mail já tem cadastro. Use a aba Entrar.'
  if (/password should be at least/i.test(m)) return 'A senha precisa ter pelo menos 6 caracteres.'
  if (/rate limit/i.test(m)) return 'Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.'
  if (/failed to fetch/i.test(m)) return 'Sem conexão com o servidor. Verifique a URL do Supabase no Vercel.'
  return m
}

export default function Login() {
  const nav = useNavigate()
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [f, setF] = useState({ name: '', clinic: '', cro: '', phone: '', email: '', password: '' })
  const [err, setErr] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: any) => setF({ ...f, [k]: e.target.value })

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(''); setInfo('')
    if (!configured) return setErr('O site ainda não está conectado ao Supabase. Cadastre VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no Vercel e faça um novo deploy.')
    setBusy(true)
    try {
      if (mode === 'in') {
        const { data, error } = await supabase.auth.signInWithPassword({ email: f.email.trim(), password: f.password })
        if (error) return setErr(humanize(error.message))
        const { data: p } = await supabase.from('profiles').select('role').eq('id', data.user.id).maybeSingle()
        nav(p?.role === 'lab' || p?.role === 'admin' ? '/admin' : '/portal')
      } else {
        if (!f.name.trim()) return setErr('Informe seu nome.')
        const { data, error } = await supabase.auth.signUp({
          email: f.email.trim(),
          password: f.password,
          options: { data: { name: f.name.trim(), clinic: f.clinic.trim(), cro: f.cro.trim(), phone: f.phone.trim() } },
        })
        if (error) return setErr(humanize(error.message))
        if (!data.session) {
          setInfo('Conta criada. Enviamos um link de confirmação para o seu e-mail. Depois de confirmar, volte e entre.')
          setMode('in')
        } else nav('/portal')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PublicBar />
      <div className="auth">
        <h2>Portal Mesquita</h2>
        <p className="muted" style={{ margin: '8px 0 24px' }}>Para dentistas e equipe do laboratório.</p>
        <div className="tabs">
          <button className={mode === 'in' ? 'on' : ''} onClick={() => { setMode('in'); setErr('') }}>Entrar</button>
          <button className={mode === 'up' ? 'on' : ''} onClick={() => { setMode('up'); setErr('') }}>Criar conta</button>
        </div>
        {err && <div className="error" role="alert">{err}</div>}
        {info && <div className="error" role="status">{info}</div>}
        <form onSubmit={submit}>
          {mode === 'up' && (
            <>
              <div className="field"><label>Nome completo</label><input value={f.name} onChange={set('name')} required /></div>
              <div className="field"><label>Clínica</label><input value={f.clinic} onChange={set('clinic')} /></div>
              <div className="grid2">
                <div className="field"><label>CRO</label><input value={f.cro} onChange={set('cro')} /></div>
                <div className="field"><label>WhatsApp</label><input value={f.phone} onChange={set('phone')} placeholder="(62) 90000-0000" /></div>
              </div>
            </>
          )}
          <div className="field"><label>E-mail</label><input type="email" value={f.email} onChange={set('email')} required autoComplete="email" /></div>
          <div className="field"><label>Senha</label><input type="password" value={f.password} onChange={set('password')} required minLength={6} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} /></div>
          <button className="btn" disabled={busy} style={{ width: '100%' }}>{busy ? 'Aguarde…' : mode === 'in' ? 'Entrar' : 'Criar conta'}</button>
        </form>
      </div>
    </>
  )
}
