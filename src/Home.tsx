import { Link } from 'react-router-dom'
import { PublicBar, StlViewer } from '../components'
import { LAB_WHATSAPP, waLink } from '../lib'

const SERVICES = [
  ['Lentes de contato dentais', 'Lâminas cerâmicas ultrafinas, com forma e cor harmonizadas ao sorriso do paciente.'],
  ['Facetas', 'Facetas em cerâmica sob medida, produzidas a partir do escaneamento do seu caso.'],
  ['Placa desprogramadora', 'Para desprogramar a musculatura mastigatória antes de registros e reabilitações.'],
  ['Placa reprogramadora', 'Para reposicionar e estabilizar a mordida ao longo do tratamento.'],
  ['Placa de esporte', 'Protetor bucal personalizado, ajustado à arcada de cada atleta.'],
  ['Placa de clareamento', 'Moldeiras personalizadas para clareamento caseiro supervisionado.'],
]

const STEPS = [
  ['Envie o caso', 'Cadastre o paciente e anexe o arquivo STL do escaneamento.'],
  ['Receba o orçamento', 'O laboratório confirma o valor e o prazo. Você aprova pelo portal.'],
  ['Acompanhe a produção', 'Cada etapa é atualizada no portal, e você é avisado.'],
  ['Receba o trabalho', 'Pronto, entregue e com o histórico salvo na sua conta.'],
]

export default function Home() {
  const wa = waLink(LAB_WHATSAPP, 'Olá! Gostaria de falar com o Laboratório Mesquita.')
  return (
    <>
      <PublicBar />
      <section className="hero">
        <div className="wrap">
          <div>
            <h1>Cada detalhe do sorriso, feito com precisão.</h1>
            <p>Lentes de contato dentais, facetas e placas sob medida. Envie o arquivo do escaneamento e acompanhe o pedido em um só lugar.</p>
            <Link to="/entrar" className="btn">Acessar o portal do dentista</Link>
          </div>
          <StlViewer demo />
        </div>
      </section>

      <section className="section" id="servicos">
        <div className="wrap">
          <h2>Serviços e especialidades</h2>
          <div className="rows">
            {SERVICES.map(([t, d]) => (
              <div className="row" key={t}>
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section" id="processo">
        <div className="wrap">
          <h2>Como funciona o portal</h2>
          <ol className="steps">
            {STEPS.map(([t, d]) => (
              <li key={t}>
                <h3>{t}</h3>
                <p className="muted">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <footer className="footer">
        <div className="wrap foot">
          <div>
            <h2>Vamos conversar sobre o seu caso?</h2>
            <p className="muted">Fale com o laboratório ou entre no portal para enviar um pedido.</p>
          </div>
          <div className="foot-actions">
            {wa && <a className="btn" href={wa} target="_blank" rel="noreferrer">Falar no WhatsApp</a>}
            <Link className="btn ghost" to="/entrar">Entrar ou criar conta</Link>
          </div>
        </div>
      </footer>
    </>
  )
}
