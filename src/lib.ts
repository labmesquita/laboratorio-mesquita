// TROQUE pelo WhatsApp do laboratório (somente números, com DDI e DDD)
export const LAB_WHATSAPP = '5562900000000'

export const STATUSES = [
  { key: 'novo', label: 'Pedido recebido' },
  { key: 'orcamento_enviado', label: 'Orçamento enviado' },
  { key: 'aprovado', label: 'Orçamento aprovado' },
  { key: 'producao', label: 'Em produção' },
  { key: 'acabamento', label: 'Acabamento' },
  { key: 'pronto', label: 'Pronto' },
  { key: 'entregue', label: 'Entregue' },
  { key: 'cancelado', label: 'Cancelado' },
]

export const statusLabel = (k: string) => STATUSES.find((s) => s.key === k)?.label ?? k
export const brl = (n: any) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString('pt-BR') : '—')
export const fmtDateTime = (d: string) => new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

export function waLink(phone: string | null | undefined, text: string) {
  const digits = (phone || '').replace(/\D/g, '')
  if (!digits) return ''
  const full = digits.startsWith('55') ? digits : '55' + digits
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`
export const LAB_WHATSAPP = '5562998528211'
}
