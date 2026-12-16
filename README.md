# Laboratório Mesquita — portal inicial

Aplicação React + Vite + Supabase para o portal do laboratório.

## Configuração local
1. Instale Node.js LTS.
2. Copie `.env.example` para `.env.local`.
3. Preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` com os dados do projeto Supabase.
4. Execute `npm install` e `npm run dev`.

## Publicação no Vercel
- Framework: Vite
- Build command: `npm run build`
- Output directory: `dist`
- Root directory: `./`
- Cadastre no Vercel as mesmas variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.

## Segurança
- Nunca coloque a chave `service_role` no navegador, no GitHub ou em variáveis `VITE_`.
- O bucket `order-files` deve permanecer privado.
- Teste com dados fictícios até revisar todas as políticas RLS e o fluxo de aprovação.
- Antes de uso real, revisar LGPD, limites de tamanho e políticas de acesso aos arquivos.

## Funcionalidades incluídas
- Login e cadastro de dentistas.
- Tela de aguardando aprovação.
- Painel administrativo com aprovação de dentistas e listagem de pedidos.
- Painel do dentista com criação de pedido e upload de STL/PLY/OBJ.
- Lista de pedidos e status.

Este é um primeiro esqueleto funcional. O preview 3D e os fluxos completos de orçamento/financeiro serão implementados em etapas posteriores.
