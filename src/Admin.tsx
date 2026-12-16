import { useEffect, useState } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import { OrdersTable, Shell } from '../components'
import { useAuth } from '../auth'
import { supabase } from '../supabase'
import { STATUSES, brl, fmtDate } from '../lib'
import OrderPage from './Order'

function Dashboard() {
  const [orders, setOrders] = useState<any[]>([])
  const [filter, setFilter] = useState('todos')
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    supabase.from('orders')
      .select('*, patient:patients(name), service:services(name), dentist:profiles!dentist_id(name,clinic)')
      .order('created_at', { ascending: false })
      .then(({ data }) => { setOrders(data || []); setLoading(false) })
  }, [])
  const count = (k: string) => orders.filter((o) => o.status === k).length
  const shown = filter === 'todos' ? orders : orders.filter((o) => o.status === filter)
  return (
    <>
      <div className="head"><h2>Pedidos</h2></div>
      <div className="chips">
        <button className={'chip' + (filter === 'todos' ? ' on' : '')} onClick={() => setFilter('todos')}>Todos ({orders.length})</button>
        {STATUSES.map((s) => (
          <button key={s.key} className={'chip' + (filter === s.key ? ' on' : '')} onClick={() => setFilter(s.key)}>{s.label} ({count(s.key)})</button>
        ))}
      </div>
      {loading ? <p className="muted">Carregando…</p> : <OrdersTable orders={shown} base="/admin/pedidos" showDentist />}
    </>
  )
}

function Finance() {
  const [rows, setRows] = useState<any[]>([])
  useEffect(() => {
    supabase.from('orders')
      .select('id, code, status, final_price, due_date, patient:patients(name), dentist:profiles!dentist_id(name,clinic), payments(amount)')
      .not('final_price', 'is', null).neq('status', 'cancelado').order('created_at', { ascending: false })
      .then(({ data }) => setRows(data || []))
  }, [])
  const paidOf = (r: any) => (r.payments || []).reduce((s: number, p: any) => s + Number(p.amount), 0)
  const total = rows.reduce((s, r) => s + Number(r.final_price), 0)
  const paid = rows.reduce((s, r) => s + paidOf(r), 0)
  return (
    <>
      <div className="head"><h2>Financeiro</h2></div>
      <div className="grid3">
        <div className="card"><p className="muted">Total orçado</p><h3>{brl(total)}</h3></div>
        <div className="card"><p className="muted">Recebido</p><h3>{brl(paid)}</h3></div>
        <div className="card"><p className="muted">Em aberto</p><h3>{brl(Math.max(total - paid, 0))}</h3></div>
      </div>
      <div className="tablewrap" style={{ marginTop: 32 }}>
        {rows.length === 0 ? <p className="muted">Quando o laboratório definir o valor final de um pedido, ele aparece aqui.</p> : (
          <table>
            <thead><tr><th>Nº</th><th>Dentista</th><th>Paciente</th><th>Valor</th><th>Pago</th><th>Em aberto</th><th>Prazo</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><Link to={`/admin/pedidos/${r.id}`}>#{r.code}</Link></td>
                  <td>{r.dentist?.name || '—'}<div className="muted">{r.dentist?.clinic}</div></td>
                  <td>{r.patient?.name || '—'}</td>
                  <td>{brl(r.final_price)}</td>
                  <td>{brl(paidOf(r))}</td>
                  <td>{brl(Math.max(Number(r.final_price) - paidOf(r), 0))}</td>
                  <td>{fmtDate(r.due_date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}

function Prices() {
  const { profile } = useAuth()
  const canEdit = profile?.role === 'admin'
  const [list, setList] = useState<any[]>([])
  const [msg, setMsg] = useState('')
  const [neu, setNeu] = useState({ name: '', price: '' })
  const load = () => supabase.from('services').select('*').order('name').then(({ data }) => setList(data || []))
  useEffect(() => { load() }, [])
  const edit = (id: string, patch: any) => setList(list.map((s) => (s.id === id ? { ...s, ...patch } : s)))
  async function save(s: any) {
    const { error } = await supabase.from('services').update({ name: s.name, description: s.description, price: Number(s.price), active: s.active }).eq('id', s.id)
    setMsg(error ? error.message : 'Preço salvo.')
  }
  async function add() {
    if (!neu.name.trim()) return
    const { error } = await supabase.from('services').insert({ name: neu.name.trim(), price: Number(neu.price || 0) })
    if (error) return setMsg(error.message)
    setNeu({ name: '', price: '' }); load()
  }
  return (
    <>
      <div className="head"><h2>Tabela de preços</h2></div>
      {msg && <div className="error" role="status">{msg}</div>}
      {!canEdit && <p className="muted" style={{ marginBottom: 16 }}>Somente o administrador pode alterar os preços.</p>}
      <div className="tablewrap">
        <table>
          <thead><tr><th>Serviço</th><th>Preço (R$)</th><th>Ativo</th>{canEdit && <th></th>}</tr></thead>
          <tbody>
            {list.map((s) => (
              <tr key={s.id}>
                <td><input disabled={!canEdit} value={s.name} onChange={(e) => edit(s.id, { name: e.target.value })} /></td>
                <td style={{ width: 160 }}><input disabled={!canEdit} type="number" step="0.01" value={s.price} onChange={(e) => edit(s.id, { price: e.target.value })} /></td>
                <td style={{ width: 80 }}><input disabled={!canEdit} type="checkbox" checked={s.active} onChange={(e) => edit(s.id, { active: e.target.checked })} style={{ width: 'auto' }} /></td>
                {canEdit && <td style={{ width: 100 }}><button className="btn ghost sm" onClick={() => save(s)}>Salvar</button></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {canEdit && (
        <div className="field inline" style={{ marginTop: 24, maxWidth: 560 }}>
          <input placeholder="Novo serviço" value={neu.name} onChange={(e) => setNeu({ ...neu, name: e.target.value })} />
          <input placeholder="Preço" type="number" step="0.01" value={neu.price} onChange={(e) => setNeu({ ...neu, price: e.target.value })} style={{ maxWidth: 140 }} />
          <button className="btn" onClick={add}>Adicionar</button>
        </div>
      )}
    </>
  )
}

function Users() {
  const [list, setList] = useState<any[]>([])
  const [msg, setMsg] = useState('')
  const load = () => supabase.from('profiles').select('*').order('created_at', { ascending: false }).then(({ data }) => setList(data || []))
  useEffect(() => { load() }, [])
  async function setRole(id: string, role: string) {
    const { error } = await supabase.from('profiles').update({ role }).eq('id', id)
    setMsg(error ? error.message : 'Função atualizada.'); load()
  }
  return (
    <>
      <div className="head"><h2>Usuários</h2></div>
      {msg && <div className="error" role="status">{msg}</div>}
      <p className="muted" style={{ marginBottom: 16 }}>Dentistas fazem pedidos. Laboratório gerencia produção e orçamentos. Administrador também altera preços e funções.</p>
      <div className="tablewrap">
        <table>
          <thead><tr><th>Nome</th><th>Clínica</th><th>CRO</th><th>WhatsApp</th><th>Função</th></tr></thead>
          <tbody>
            {list.map((u) => (
              <tr key={u.id}>
                <td>{u.name || '—'}</td><td>{u.clinic || '—'}</td><td>{u.cro || '—'}</td><td>{u.phone || '—'}</td>
                <td style={{ width: 180 }}>
                  <select value={u.role} onChange={(e) => setRole(u.id, e.target.value)}>
                    <option value="dentist">Dentista</option><option value="lab">Laboratório</option><option value="admin">Administrador</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

export default function Admin() {
  const { profile } = useAuth()
  return (
    <Shell>
      <Routes>
        <Route index element={<Dashboard />} />
        <Route path="pedidos/:id" element={<OrderPage staff />} />
        <Route path="financeiro" element={<Finance />} />
        <Route path="precos" element={<Prices />} />
        {profile?.role === 'admin' && <Route path="clientes" element={<Users />} />}
      </Routes>
    </Shell>
  )
}
