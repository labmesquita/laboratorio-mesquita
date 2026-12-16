import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { supabase, hasSupabaseConfig } from "./supabase";
import type { Session } from "@supabase/supabase-js";
import { Activity, ArrowRight, Check, Clock3, FileUp, LogOut, Plus, ShieldCheck, UserRound, X } from "lucide-react";

type Profile = { id: string; full_name: string; role: "admin" | "dentist"; is_approved: boolean; phone?: string | null };
type Order = { id: string; order_code?: string | null; patient_name?: string | null; status?: string | null; material?: string | null; due_date?: string | null; created_at?: string };

const services = ["Placa desprogramadora", "Placa reprogramadora", "Placa esportiva", "Placa de clareamento", "Coroa", "Faceta/Lente", "Protocolo sobre implantes", "Provisório"];

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingDentists, setPendingDentists] = useState<Profile[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [serviceId, setServiceId] = useState("");
  const [patient, setPatient] = useState("");
  const [tooth, setTooth] = useState("");
  const [material, setMaterial] = useState("");
  const [notes, setNotes] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [upload, setUpload] = useState<File | null>(null);

  useEffect(() => {
    if (!hasSupabaseConfig) { setLoading(false); return; }
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); if (data.session) void loadProfile(data.session.user.id); else setLoading(false); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      if (next) { setLoading(true); setTimeout(() => void loadProfile(next.user.id), 0); }
      else { setProfile(null); setLoading(false); }
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  async function loadProfile(userId: string) {
    const { data, error } = await supabase.from("profiles").select("id,full_name,role,is_approved,phone").eq("id", userId).maybeSingle();
    if (error) setMessage("Não foi possível carregar seu perfil: " + error.message);
    setProfile(data as Profile | null);
    setLoading(false);
  }

  async function loadDashboard() {
    if (!profile || !session) return;
    if (profile.role === "admin") {
      const [{ data: dentists }, { data: allOrders }] = await Promise.all([
        supabase.from("profiles").select("id,full_name,role,is_approved,phone").eq("role", "dentist").eq("is_approved", false),
        supabase.from("orders").select("id,order_code,patient_name,status,material,due_date,created_at").order("created_at", { ascending: false }).limit(100)
      ]);
      setPendingDentists((dentists || []) as Profile[]);
      setOrders((allOrders || []) as Order[]);
    } else {
      const { data } = await supabase.from("orders").select("id,order_code,patient_name,status,material,due_date,created_at").eq("dentist_id", session.user.id).order("created_at", { ascending: false });
      setOrders((data || []) as Order[]);
    }
  }

  useEffect(() => { if (profile?.is_approved) void loadDashboard(); }, [profile?.id, profile?.is_approved]);

  async function submitAuth(e: FormEvent) {
    e.preventDefault(); setBusy(true); setMessage("");
    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMessage(error.message);
    } else {
      const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName } } });
      if (error) setMessage(error.message);
      else if (data.user) {
        const { error: profileError } = await supabase.from("profiles").insert({ id: data.user.id, full_name: fullName, phone, role: "dentist", is_approved: false });
        if (profileError) setMessage("Conta criada, mas não foi possível criar o perfil: " + profileError.message);
        else setMessage("Cadastro enviado! Aguarde a aprovação do Laboratório Mesquita.");
      }
    }
    setBusy(false);
  }

  async function approveDentist(id: string) {
    const { error } = await supabase.from("profiles").update({ is_approved: true }).eq("id", id);
    if (error) setMessage("Não foi possível aprovar: " + error.message);
    else { setMessage("Dentista aprovado."); await loadDashboard(); }
  }

  async function createOrder(e: FormEvent) {
    e.preventDefault();
    if (!session || !profile) return;
    setBusy(true); setMessage("");
    const { data: service } = await supabase.from("services").select("id").eq("name", serviceId).maybeSingle();
    const { data: order, error } = await supabase.from("orders").insert({
      dentist_id: session.user.id, patient_name: patient, tooth_number: tooth || null,
      service_id: service?.id || null, material: material || null, due_date: dueDate || null,
      notes, status: "received", budget_mode: "manual"
    }).select("id").single();
    if (error) { setMessage("Erro ao criar pedido: " + error.message); setBusy(false); return; }
    if (upload && order) {
      const safeName = upload.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `${session.user.id}/${order.id}/${Date.now()}-${safeName}`;
      const { error: fileError } = await supabase.storage.from("order-files").upload(path, upload, { upsert: false });
      if (fileError) setMessage("Pedido criado, mas houve erro no arquivo: " + fileError.message);
      else {
        const ext = upload.name.split(".").pop()?.toLowerCase();
        const { error: metaError } = await supabase.from("order_files").insert({
          order_id: order.id, uploaded_by: session.user.id, object_path: path,
          original_filename: upload.name, file_format: ext, size_bytes: upload.size
        });
        if (metaError) setMessage("Arquivo enviado, mas não foi possível salvar os dados: " + metaError.message);
      }
    }
    setPatient(""); setTooth(""); setNotes(""); setUpload(null); setDueDate("");
    if (!message) setMessage("Pedido enviado ao laboratório.");
    await loadDashboard(); setBusy(false);
  }

  async function signOut() { await supabase.auth.signOut(); }

  if (!hasSupabaseConfig) return <main className="setup"><div className="brand">LM<span>.</span></div><p className="eyebrow">PORTAL PROFISSIONAL</p><h1>Laboratório<br/>Mesquita</h1><p>Seu portal digital está preparado. Falta conectar as credenciais públicas do Supabase.</p><div className="notice">Configure <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code> nas variáveis de ambiente do projeto.</div></main>;
  if (loading) return <div className="center">Carregando portal…</div>;
  if (!session) return <main className="auth-shell"><section className="auth-card"><div className="brand">LM<span>.</span></div><p className="eyebrow">PORTAL PROFISSIONAL</p><h1>{mode === "login" ? "Bem-vindo." : "Solicite seu acesso."}</h1><p className="muted">Laboratório Mesquita · excelência em prótese dentária</p>
    <form onSubmit={submitAuth}>
      {mode === "signup" && <><label>Nome completo<input required value={fullName} onChange={e=>setFullName(e.target.value)} /></label><label>Telefone<input value={phone} onChange={e=>setPhone(e.target.value)} /></label></>}
      <label>E-mail<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} /></label>
      <label>Senha<input type="password" minLength={6} required value={password} onChange={e=>setPassword(e.target.value)} /></label>
      <button className="primary" disabled={busy}>{busy ? "Aguarde…" : mode === "login" ? "Entrar" : "Enviar cadastro"} <ArrowRight size={17}/></button>
    </form>
    <button className="text-button" onClick={()=>{setMode(mode==="login"?"signup":"login");setMessage("");}}>{mode==="login"?"Sou dentista e quero me cadastrar":"Já tenho acesso"}</button>
    {message && <p className="message">{message}</p>}
  </section></main>;

  if (!profile) return <main className="center"><div className="notice">Seu usuário está autenticado, mas ainda não tem perfil associado. Entre em contato com o laboratório.</div><button onClick={signOut}>Sair</button></main>;
  if (profile.role !== "admin" && !profile.is_approved) return <main className="center"><div className="brand">LM<span>.</span></div><Clock3 size={34}/><h1>Cadastro em análise</h1><p className="muted">Seu acesso será liberado após a aprovação do Laboratório Mesquita.</p><button className="outline" onClick={signOut}>Sair</button></main>;

  return <main className="dashboard">
    <header className="topbar"><div className="brand">LM<span>.</span></div><div><small>LABORATÓRIO MESQUITA</small><strong>{profile.role === "admin" ? "Painel administrativo" : "Portal do dentista"}</strong></div><button className="icon-button" onClick={signOut} title="Sair"><LogOut size={18}/></button></header>
    <section className="welcome"><p className="eyebrow">ÁREA {profile.role === "admin" ? "ADMINISTRATIVA" : "DO PROFISSIONAL"}</p><h1>Olá, {profile.full_name?.split(" ")[0] || "bem-vindo"}.</h1><p className="muted">{profile.role === "admin" ? "Gerencie cadastros, pedidos e o fluxo do laboratório." : "Acompanhe seus pedidos e envie novos trabalhos ao laboratório."}</p></section>
    {message && <div className="notice">{message}<button onClick={()=>setMessage("")}><X size={15}/></button></div>}
    {profile.role === "admin" ? <>
      <section className="stats"><div><span>Dentistas aguardando</span><strong>{pendingDentists.length}</strong></div><div><span>Pedidos listados</span><strong>{orders.length}</strong></div><div><span>Status</span><strong>Ativo</strong></div></section>
      <section className="panel"><div className="section-heading"><div><p className="eyebrow">ACESSOS</p><h2>Solicitações de cadastro</h2></div><ShieldCheck/></div>
        {pendingDentists.length===0 ? <p className="empty">Nenhum cadastro pendente no momento.</p> : pendingDentists.map(d=><div className="list-row" key={d.id}><div><strong>{d.full_name}</strong><small>{d.phone || "Telefone não informado"}</small></div><button className="small-primary" onClick={()=>approveDentist(d.id)}><Check size={15}/> Aprovar</button></div>)}
      </section>
    </> : <section className="panel"><div className="section-heading"><div><p className="eyebrow">NOVO TRABALHO</p><h2>Enviar pedido</h2></div><Plus/></div>
      <form className="order-form" onSubmit={createOrder}>
        <label>Paciente<input required value={patient} onChange={e=>setPatient(e.target.value)} /></label>
        <label>Serviço<select required value={serviceId} onChange={e=>setServiceId(e.target.value)}><option value="">Selecione</option>{services.map(s=><option key={s}>{s}</option>)}</select></label>
        <div className="two"><label>Dente / região<input value={tooth} onChange={e=>setTooth(e.target.value)} /></label><label>Material<input value={material} onChange={e=>setMaterial(e.target.value)} /></label></div>
        <label>Previsão desejada<input type="date" value={dueDate} onChange={e=>setDueDate(e.target.value)} /></label>
        <label>Observações<textarea value={notes} onChange={e=>setNotes(e.target.value)} rows={3}/></label>
        <label className="file-input"><FileUp size={18}/> Arquivo digital (STL, PLY ou OBJ)<input type="file" accept=".stl,.ply,.obj" onChange={e=>setUpload(e.target.files?.[0] || null)}/>{upload && <small>{upload.name}</small>}</label>
        <button className="primary" disabled={busy}>{busy?"Enviando…":"Enviar pedido"} <ArrowRight size={17}/></button>
      </form>
    </section>}
    <section className="panel"><div className="section-heading"><div><p className="eyebrow">ACOMPANHAMENTO</p><h2>{profile.role==="admin"?"Pedidos do laboratório":"Meus pedidos"}</h2></div><Activity/></div>
      {orders.length===0 ? <p className="empty">Nenhum pedido cadastrado ainda.</p> : orders.map(o=><div className="order-row" key={o.id}><div><strong>{o.patient_name || "Pedido sem paciente"}</strong><small>{o.order_code || o.id.slice(0,8)} · {o.material || "Material a definir"}</small></div><span className="status">{o.status || "recebido"}</span></div>)}
    </section>
    <footer>LABORATÓRIO MESQUITA · PORTAL DIGITAL</footer>
  </main>;
}