/**
 * Edge Function: daily-profits
 *
 * Pode ser acionada de duas formas:
 * 1. Via cron do pg_cron (recomendado — ver SQL de configuração)
 * 2. Via HTTP POST com o header Authorization: Bearer <SERVICE_ROLE_KEY>
 *
 * Uso via HTTP (para testes):
 *   curl -X POST https://<PROJECT_ID>.supabase.co/functions/v1/daily-profits \
 *     -H "Authorization: Bearer <SERVICE_ROLE_KEY>"
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  // Valida que é o service_role (admin)
  const authHeader = req.headers.get('Authorization') ?? ''
  const token      = authHeader.replace('Bearer ', '')

  if (token !== Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )

  // Chama a função SQL que já tem toda a lógica
  const { data, error } = await supabase.rpc('calcular_rendimentos_diarios')

  if (error) {
    console.error('Erro ao calcular rendimentos:', error)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  console.log('Rendimentos calculados:', data)
  return new Response(JSON.stringify(data), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
})
