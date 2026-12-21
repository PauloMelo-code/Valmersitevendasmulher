import type http from 'node:http';
import { ehKit, KIT } from './kit.ts';
import { opcional, PIXEL, SITE_URL, URL_API } from './ambiente.ts';

// Purchase pelo servidor (API de Conversões da Meta). Repete o que o Pixel do /obrigado já manda (consentimento.js),
// com o mesmo event_id para a Meta contar uma vez só. LGPD: só para quem aceitou os cookies no /comprar, e sem
// nome, e-mail, celular, CPF ou endereço (nem em hash). Sem META_CAPI_TOKEN nada é enviado.
export const META = {
  token: opcional('META_CAPI_TOKEN', /^\S{20,}$/, 'deve ser o token da API de Conversões, sem espaço', true),
  base: (opcional('META_API_URL', URL_API, 'deve ser https:// (ou http://127.0.0.1 em teste local)') || 'https://graph.facebook.com/v27.0').replace(/\/+$/, ''),
  teste: opcional('META_TEST_EVENT_CODE', /^TEST\w{1,20}$/, 'deve ser o código da aba "Testar eventos" (ex.: TEST12345)'),
};
export const metaLigada = () => !!META.token && !!PIXEL;

export type DadosMeta = { url: string; ip: string; ua: string; fbp?: string; fbc?: string };

// Lidos na hora do pedido, quando o navegador do comprador está aqui; a confirmação chega depois, por webhook.
export function dadosDoNavegador(req: http.IncomingMessage, ip: string): DadosMeta {
  const cookie = (nome: string) => new RegExp(`(?:^|;\\s*)${nome}=(fb\\.\\d\\.\\d+\\.[\\w-]{1,400})(?:;|$)`).exec(req.headers.cookie ?? '')?.[1];
  return { url: `${SITE_URL}/obrigado`, ip, ua: String(req.headers['user-agent'] ?? '').slice(0, 500), fbp: cookie('_fbp'), fbc: cookie('_fbc') };
}

type Venda = { produto?: string; orderNsu: string; valorCentavos: number; pagoEm: Date; metaDados: DadosMeta };

// Devolve '' se a Meta aceitou ou a mensagem do erro. O token vai no corpo, nunca na URL (URL aparece em log).
export async function enviarPurchase(p: Venda): Promise<string> {
  const d = p.metaDados;
  try {
    const r = await fetch(`${META.base}/${PIXEL}/events`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        data: [{
          event_name: 'Purchase', event_time: Math.floor(p.pagoEm.getTime() / 1000), event_id: `compra-${p.orderNsu}`,
          action_source: 'website', event_source_url: d.url,
          user_data: { client_ip_address: d.ip, client_user_agent: d.ua, fbp: d.fbp, fbc: d.fbc },
          custom_data: { currency: 'BRL', value: p.valorCentavos / 100, content_name: ehKit(p) ? KIT.nome : 'Liderança Inteligente', order_id: p.orderNsu },
        }],
        ...(META.teste ? { test_event_code: META.teste } : {}),
        access_token: META.token,
      }),
    });
    const b = (await r.json().catch(() => null)) as { error?: { message?: string } } | null;
    return r.ok ? '' : `Meta respondeu ${r.status}: ${String(b?.error?.message ?? 'sem detalhe').replaceAll(META.token, '***').slice(0, 160)}`;
  } catch (e) {
    return `sem resposta da Meta (${(e as Error).name})`;
  }
}
