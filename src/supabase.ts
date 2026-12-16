import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

// Se as variáveis não existirem, o site abre normalmente e o login mostra um aviso claro.
export const configured = Boolean(url && key)
export const supabase = createClient(url || 'http://localhost', key || 'sem-chave')
