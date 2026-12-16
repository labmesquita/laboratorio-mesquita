import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import * as THREE from 'three'
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { useAuth } from './auth'
import { brl, fmtDate, statusLabel } from './lib'

export function PublicBar() {
  const { session } = useAuth()
  return (
    <header className="bar">
      <div className="wrap">
        <Link to="/" className="brand">Laboratório Mesquita</Link>
        <nav>
          <a href="/#servicos">Serviços</a>
          <a href="/#processo">Como funciona</a>
          <Link to={session ? '/portal' : '/entrar'} className="btn sm">{session ? 'Abrir portal' : 'Acessar o portal'}</Link>
        </nav>
      </div>
    </header>
  )
}

export function Shell({ children }: { children: ReactNode }) {
  const { profile, signOut } = useAuth()
  const nav = useNavigate()
  const staff = profile?.role === 'lab' || profile?.role === 'admin'
  const admin = profile?.role === 'admin'
  const cls = ({ isActive }: { isActive: boolean }) => (isActive ? 'on' : '')
  return (
    <>
      <header className="bar">
        <div className="wrap">
          <Link to="/" className="brand">Mesquita</Link>
          <nav>
            {staff ? (
              <>
                <NavLink end to="/admin" className={cls}>Pedidos</NavLink>
                <NavLink to="/admin/financeiro" className={cls}>Financeiro</NavLink>
                <NavLink to="/admin/precos" className={cls}>Preços</NavLink>
                {admin && <NavLink to="/admin/clientes" className={cls}>Usuários</NavLink>}
              </>
            ) : (
              <>
                <NavLink end to="/portal" className={cls}>Meus pedidos</NavLink>
                <NavLink to="/portal/novo" className={cls}>Novo pedido</NavLink>
                <NavLink to="/portal/pacientes" className={cls}>Pacientes</NavLink>
              </>
            )}
            <button className="btn ghost sm" onClick={async () => { await signOut(); nav('/') }}>Sair</button>
          </nav>
        </div>
      </header>
      <main className="wrap page">{children}</main>
    </>
  )
}

export function StatusBadge({ status }: { status: string }) {
  const dark = status === 'pronto' || status === 'entregue'
  return <span className={'badge' + (dark ? ' dark' : '')}>{statusLabel(status)}</span>
}

export function OrdersTable({ orders, base, showDentist }: { orders: any[]; base: string; showDentist?: boolean }) {
  if (!orders.length) return <p className="muted">Nenhum pedido por aqui ainda.</p>
  return (
    <div className="tablewrap">
      <table>
        <thead>
          <tr>
            <th>Nº</th>
            {showDentist && <th>Dentista</th>}
            <th>Paciente</th><th>Serviço</th><th>Status</th><th>Prazo</th><th>Valor</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id}>
              <td><Link to={`${base}/${o.id}`}>#{o.code}</Link></td>
              {showDentist && <td>{o.dentist?.name || '—'}<div className="muted">{o.dentist?.clinic}</div></td>}
              <td>{o.patient?.name || '—'}</td>
              <td>{o.service?.name || '—'}</td>
              <td><StatusBadge status={o.status} /></td>
              <td>{fmtDate(o.due_date)}</td>
              <td>{o.final_price != null ? brl(o.final_price) : <span className="muted">{brl(o.estimated_price)} (estimado)</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// Visualizador 3D. Sem arquivo e com demo=true, mostra a casca de uma faceta girando.
export function StlViewer({ data, demo = false }: { data?: ArrayBuffer | null; demo?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || (!data && !demo)) return
    let geo: THREE.BufferGeometry
    try {
      geo = demo
        ? new THREE.SphereGeometry(1, 44, 30, -1.05, 2.1, 0.55, 2.0)
        : new STLLoader().parse(data as ArrayBuffer)
    } catch {
      el.textContent = 'Não foi possível ler este arquivo STL.'
      return
    }
    geo.center()
    geo.computeBoundingSphere()
    const r = geo.boundingSphere!.radius || 1

    const w = el.clientWidth || 400
    const h = el.clientHeight || 400
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(35, w / h, r / 100, r * 100)
    camera.position.set(r * 1.2, r * 0.7, r * 3.3)
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(w, h)
    el.appendChild(renderer.domElement)

    scene.add(new THREE.AmbientLight(0xffffff, 0.75))
    const light = new THREE.DirectionalLight(0xffffff, 1.4)
    light.position.set(r, r * 2, r * 3)
    scene.add(light)

    const mat = demo
      ? new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true })
      : new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.5, metalness: 0.05, side: THREE.DoubleSide })
    const mesh = new THREE.Mesh(geo, mat)
    if (demo) mesh.scale.set(0.8, 1.3, 0.5)
    scene.add(mesh)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.autoRotate = true
    controls.autoRotateSpeed = demo ? 1.4 : 0.8
    controls.enableZoom = !demo
    controls.enablePan = false

    let raf = 0
    const loop = () => { controls.update(); renderer.render(scene, camera); raf = requestAnimationFrame(loop) }
    loop()

    const ro = new ResizeObserver(() => {
      const nw = el.clientWidth, nh = el.clientHeight
      if (!nw || !nh) return
      camera.aspect = nw / nh
      camera.updateProjectionMatrix()
      renderer.setSize(nw, nh)
    })
    ro.observe(el)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      controls.dispose()
      geo.dispose()
      mat.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [data, demo])
  return <div ref={ref} className="viewer" aria-label={demo ? 'Modelo 3D de uma faceta' : 'Visualização 3D do arquivo STL'} />
}
