import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { StatusBadge, StlViewer } from '../components'
import { useAuth } from '../auth'
import { supabase } from '../supabase'
import { LAB_WHATSAPP, STATUSES, brl, fmtDate, fmtDateTime, statusLabel, waLink } from '../lib'

export default function OrderPage({ staff }: { staff: boolean }) {
  const { id } = useParams()
  const { profile } = useAuth()
  const [o, setO] = useState<any>(null)
  const [events, setEvents] = useState<any[]>([])
  const [pays, setPays] = useState<any[]>([])
  const [stl, setStl] = useState<ArrayBuffer | null>(null)
  const [msg, setMsg] = useState('')
  const [form, setForm] = useState({ price: '', status: 'novo', note: '', due: '' })
  const [pay, setPay] = useState({ amount: '', method: 'pix', note: '' })

  async function load() {
    const { data } = await supabase.from('orders')
      .select('*, patient:patients(name), service:services(name), dentist:profiles!dentist_id(name,clinic,phone)')
      .eq('id', id).single()
    setO(data)
    if (data) setForm({ price: String(data.final_price ?? data.estimated_price ?? ''), status: data.status, note: '', due: data.due_date ?? '' })
    const ev = await supabase.from('order_events').select('*').eq('order_id', id).order('created_at', { ascending: false })
    setEvents(ev.data || [])
    const p = await supabase.from('payments').select('*').eq('order_id', id).order('paid_at', { ascending: false })
    setPays(p.data || [])
  }
  useEffect(() => { load() }, [id])

  useEffect(() => {
    if (!o?.stl_path) return
    supabase.storage.from('stl-files').download(o.stl_path).then(async ({ data }) => { if (data) setStl(await data.arrayBuffer()) })
  }, [o?.stl_path])

  if (!o) return <p className="muted">Carregando pedido…</p>

  const paid = pays.reduce((s, p) => s + Number(p.amount), 0)
  const total = o.final_price != null ? Number(o.final_price) : null
  const back = staff ? '/admin' : '/portal'

  async function save() {
    setMsg('')
    const { error } = await supabase.from('orders').update({
      final_price: form.price === '' ? null : Number(form.price),
      status: form.status, status_note: form.note || null, due_date: form.due || null,
    }).eq('id', id)
    if (error) return setMsg(error.message)
    setMsg('Alterações salvas.'); load()
  }
  async function approve() {
    const { error } = await supabase.rpc('approve_order', { p_order_id: id })
    if (error) return setMsg(error.message)
    setMsg('Orçamento aprovado. O laboratório já foi avisado no portal.'); load()
  }
  async function addPayment() {
    const amount = Number(pay.amount)
    if (!amount) return setMsg('Informe o valor do pagamento.')
    const { error } = await supabase.from('payments').insert({ order_id: id, amount, method: pay.method, note: pay.note || null })
    if (error) return setMsg(error.message)
    setPay({ amount: '', method: 'pix', note: '' }); setMsg('Pagamento registrado.'); load()
  }

  const wa = staff
    ? waLink(o.dentist?.phone, `Olá, ${o.dentist?.name || 'doutor(a)'}! Pedido #${o.code} (${o.patient?.name || 'paciente'}): ${statusLabel(o.status)}.` + (total != null ? ` Valor: ${brl(total)}.` : '') + (o.due_date ? ` Prazo: ${fmtDate(o.due_date)}.` : '') + ' Acompanhe pelo portal do Laboratório Mesquita.')
    : waLink(LAB_WHATSAPP, `Olá! Sobre o pedido #${o.code} (${o.patient?.name || 'paciente'}).`)

  return (
    <>
      <p style={{ marginBottom: 12 }}><Link to={back}>← Voltar aos pedidos</Link></p>
      <div className="head">
        <h2>Pedido #{o.code}</h2>
        <StatusBadge status={o.status} />
      </div>
      {msg && <div className="error" role="status">{msg}</div>}

      <div className="grid2">
        <div>
          <div className="card" style={{ marginBottom: 24 }}>
            <dl className="dl">
              {staff && <><dt>Dentista</dt><dd>{o.dentist?.name || '—'}{o.dentist?.clinic ? ` · ${o.dentist.clinic}` : ''}</dd></>}
              <dt>Paciente</dt><dd>{o.patient?.name || '—'}</dd>
              <dt>Serviço</dt><dd>{o.service?.name || '—'} × {o.quantity}</dd>
              <dt>Dentes</dt><dd>{o.teeth || '—'}</dd>
              <dt>Cor</dt><dd>{o.shade || '—'}</dd>
              <dt>Observações</dt><dd>{o.notes || '—'}</dd>
              <dt>Criado em</dt><dd>{fmtDateTime(o.created_at)}</dd>
              <dt>Prazo</dt><dd>{fmtDate(o.due_date)}</dd>
            </dl>
          </div>
          {o.stl_path ? (stl ? <StlViewer data={stl} /> : <div className="viewer empty">Carregando o arquivo 3D…</div>) : <div className="viewer empty">Nenhum arquivo STL foi enviado neste pedido.</div>}
        </div>

        <div>
          {!staff && (
            <div className="card" style={{ marginBottom: 24 }}>
              <h3 style={{ marginBottom: 12 }}>Orçamento</h3>
              <p className="muted">Valor estimado: {brl(o.estimated_price)}</p>
              <p style={{ margin: '6px 0 16px' }}>Valor do laboratório: <strong>{total != null ? brl(total) : 'aguardando o laboratório'}</strong></p>
              {o.status === 'orcamento_enviado' && <button className="btn" onClick={approve}>Aprovar orçamento</button>}
              {total != null && <p className="muted" style={{ marginTop: 12 }}>Pago: {brl(paid)} · Em aberto: {brl(Math.max(total - paid, 0))}</p>}
            </div>
          )}

          {staff && (
            <div className="card" style={{ marginBottom: 24 }}>
              <h3 style={{ marginBottom: 16 }}>Gerenciar pedido</h3>
              <div className="grid2">
                <div className="field"><label>Valor final (R$)</label><input type="number" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></div>
                <div className="field"><label>Prazo de entrega</label><input type="date" value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} /></div>
              </div>
              <div className="field">
                <label>Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  {STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                </select>
              </div>
              <div className="field"><label>Recado para o dentista (aparece no histórico)</label><textarea rows={2} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>
              <p className="muted" style={{ marginBottom: 14 }}>Para enviar o orçamento: preencha o valor final e escolha o status “Orçamento enviado”.</p>
              <button className="btn" onClick={save}>Salvar alterações</button>
            </div>
          )}

          {staff && (
            <div className="card" style={{ marginBottom: 24 }}>
              <h3 style={{ marginBottom: 12 }}>Pagamentos</h3>
              <p className="muted" style={{ marginBottom: 12 }}>Pago: {brl(paid)}{total != null ? ` de ${brl(total)} · Em aberto: ${brl(Math.max(total - paid, 0))}` : ''}</p>
              <div className="grid2">
                <div className="field"><label>Valor (R$)</label><input type="number" step="0.01" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} /></div>
                <div className="field"><label>Forma</label>
                  <select value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })}>
                    <option value="pix">Pix</option><option value="cartao">Cartão</option><option value="boleto">Boleto</option><option value="dinheiro">Dinheiro</option><option value="transferencia">Transferência</option>
                  </select>
                </div>
              </div>
              <button className="btn ghost sm" onClick={addPayment}>Registrar pagamento</button>
              {pays.length > 0 && (
                <ul className="plain" style={{ marginTop: 16 }}>
                  {pays.map((p) => <li key={p.id}>{brl(p.amount)} · {p.method} · {fmtDateTime(p.paid_at)}</li>)}
                </ul>
              )}
            </div>
          )}

          {wa && <p style={{ marginBottom: 24 }}><a className="btn ghost" href={wa} target="_blank" rel="noreferrer">{staff ? 'Avisar o dentista no WhatsApp' : 'Falar com o laboratório no WhatsApp'}</a></p>}

          <h3 style={{ marginBottom: 14 }}>Histórico</h3>
          <ul className="timeline">
            {events.map((e) => (
              <li key={e.id}>
                <strong>{statusLabel(e.status)}</strong> <span className="muted">· {fmtDateTime(e.created_at)}</span>
                {e.note && <div>{e.note}</div>}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  )
}
