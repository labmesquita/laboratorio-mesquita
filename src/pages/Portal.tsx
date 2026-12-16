import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Route, Routes, useNavigate } from 'react-router-dom'
import { OrdersTable, Shell, StlViewer } from '../components'
import { useAuth } from '../auth'
import { supabase } from '../supabase'
import { brl, fmtDate } from '../lib'
import OrderPage from './Order'

function MyOrders() {
  const [orders, setOrders] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    supabase.from('orders').select('*, patient:patients(name), service:services(name)').order('created_at', { ascending: false })
      .then(({ data }) => { setOrders(data || []); setLoading(false) })
  }, [])
  return (
    <>
      <div className="head">
        <h2>Meus pedidos</h2>
        <Link className="btn" to="/portal/novo">Novo pedido</Link>
      </div>
      {loading ? <p className="muted">Carregando…</p> : <OrdersTable orders={orders} base="/portal/pedidos" />}
    </>
  )
}

function NewOrder() {
  const { session } = useAuth()
  const nav = useNavigate()
  const [patients, setPatients] = useState<any[]>([])
  const [services, setServices] = useState<any[]>([])
  const [patientId, setPatientId] = useState('')
  const [newPatient, setNewPatient] = useState('')
  const [serviceId, setServiceId] = useState('')
  const [qty, setQty] = useState(1)
  const [teeth, setTeeth] = useState('')
  const [shade, setShade] = useState('')
  const [notes, setNotes] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [stl, setStl] = useState<ArrayBuffer | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const loadPatients = () => supabase.from('patients').select('id,name').order('name').then(({ data }) => setPatients(data || []))
  useEffect(() => {
    loadPatients()
    supabase.from('services').select('*').eq('active', true).order('name').then(({ data }) => setServices(data || []))
  }, [])

  const svc = services.find((s) => s.id === serviceId)

  async function addPatient() {
    if (!newPatient.trim()) return
    const { data, error } = await supabase.from('patients').insert({ dentist_id: session.user.id, name: newPatient.trim() }).select('id').single()
    if (error) return setErr(error.message)
    setNewPatient(''); await loadPatients(); setPatientId(data.id)
  }

  async function pickFile(f: File | null) {
    setFile(f)
    setStl(f ? await f.arrayBuffer() : null)
  }

  async function submit(e: FormEvent) {
    e.preventDefault(); setErr('')
    if (!patientId || !serviceId) return setErr('Escolha o paciente e o serviço.')
    setBusy(true)
    let path: string | null = null
    if (file) {
      path = `${session.user.id}/${Date.now()}-${file.name.replace(/[^\w.\-]/g, '_')}`
      const up = await supabase.storage.from('stl-files').upload(path, file)
      if (up.error) { setBusy(false); return setErr('Não foi possível enviar o arquivo: ' + up.error.message) }
    }
    const { data, error } = await supabase.from('orders').insert({
      dentist_id: session.user.id, patient_id: patientId, service_id: serviceId, quantity: qty,
      teeth, shade, notes, stl_path: path, estimated_price: Number(svc?.price || 0) * qty,
    }).select('id').single()
    setBusy(false)
    if (error) return setErr(error.message)
    nav(`/portal/pedidos/${data.id}`)
  }

  return (
    <>
      <div className="head"><h2>Novo pedido</h2></div>
      {err && <div className="error" role="alert">{err}</div>}
      <form onSubmit={submit} className="grid2">
        <div>
          <div className="field">
            <label>Paciente</label>
            <select value={patientId} onChange={(e) => setPatientId(e.target.value)}>
              <option value="">Selecione…</option>
              {patients.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="field inline">
            <input placeholder="Ou cadastre um novo paciente" value={newPatient} onChange={(e) => setNewPatient(e.target.value)} />
            <button type="button" className="btn ghost" onClick={addPatient}>Adicionar</button>
          </div>
          <div className="field">
            <label>Serviço</label>
            <select value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
              <option value="">Selecione…</option>
              {services.map((s) => <option key={s.id} value={s.id}>{s.name}{Number(s.price) > 0 ? ` — ${brl(s.price)}` : ''}</option>)}
            </select>
          </div>
          <div className="grid2">
            <div className="field"><label>Quantidade</label><input type="number" min={1} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value)))} /></div>
            <div className="field"><label>Dentes (ex.: 11, 12, 21)</label><input value={teeth} onChange={(e) => setTeeth(e.target.value)} /></div>
          </div>
          <div className="field"><label>Cor</label><input value={shade} onChange={(e) => setShade(e.target.value)} placeholder="Ex.: BL2, A1" /></div>
          <div className="field"><label>Observações</label><textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
          {svc && Number(svc.price) > 0 && <p className="muted" style={{ marginBottom: 16 }}>Valor estimado: {brl(Number(svc.price) * qty)}. O laboratório confirma o orçamento final.</p>}
          <button className="btn" disabled={busy}>{busy ? 'Enviando…' : 'Enviar pedido'}</button>
        </div>
        <div>
          <div className="field">
            <label>Arquivo STL do escaneamento</label>
            <input type="file" accept=".stl" onChange={(e) => pickFile(e.target.files?.[0] || null)} />
          </div>
          {stl ? <StlViewer data={stl} /> : <div className="viewer empty">A visualização 3D aparece aqui depois que você escolher o arquivo.</div>}
        </div>
      </form>
    </>
  )
}

function Patients() {
  const { session } = useAuth()
  const [list, setList] = useState<any[]>([])
  const [name, setName] = useState('')
  const [birth, setBirth] = useState('')
  const [notes, setNotes] = useState('')
  const [err, setErr] = useState('')
  const load = () => supabase.from('patients').select('*').order('name').then(({ data }) => setList(data || []))
  useEffect(() => { load() }, [])
  async function add(e: FormEvent) {
    e.preventDefault(); setErr('')
    const { error } = await supabase.from('patients').insert({ dentist_id: session.user.id, name: name.trim(), birth_date: birth || null, notes })
    if (error) return setErr(error.message)
    setName(''); setBirth(''); setNotes(''); load()
  }
  return (
    <>
      <div className="head"><h2>Pacientes</h2></div>
      <div className="grid2">
        <form onSubmit={add} className="card">
          <h3 style={{ marginBottom: 16 }}>Novo paciente</h3>
          {err && <div className="error" role="alert">{err}</div>}
          <div className="field"><label>Nome</label><input value={name} onChange={(e) => setName(e.target.value)} required /></div>
          <div className="field"><label>Data de nascimento</label><input type="date" value={birth} onChange={(e) => setBirth(e.target.value)} /></div>
          <div className="field"><label>Observações</label><textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
          <button className="btn">Salvar paciente</button>
        </form>
        <div className="tablewrap">
          {list.length === 0 ? <p className="muted">Você ainda não cadastrou pacientes.</p> : (
            <table>
              <thead><tr><th>Nome</th><th>Nascimento</th></tr></thead>
              <tbody>{list.map((p) => <tr key={p.id}><td>{p.name}</td><td>{fmtDate(p.birth_date)}</td></tr>)}</tbody>
            </table>
          )}
        </div>
      </div>
    </>
  )
}

export default function Portal() {
  return (
    <Shell>
      <Routes>
        <Route index element={<MyOrders />} />
        <Route path="novo" element={<NewOrder />} />
        <Route path="pacientes" element={<Patients />} />
        <Route path="pedidos/:id" element={<OrderPage staff={false} />} />
      </Routes>
    </Shell>
  )
}
