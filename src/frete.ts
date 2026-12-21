import { opcional } from './ambiente.ts';
import { KIT } from './kit.ts';
import { cotar, MELHOR_ENVIO, type ConfigME } from './melhorenvio.ts';

// Frete do kit: a editora paga tudo nas faixas de CEP grátis e, no resto do Brasil, absorve até FRETE_ABSORVE_CENTAVOS.
// As três variáveis mudam a regra pelo Easypanel, sem mexer no código.
const centavos = (nome: string, padrao: number) => Number(opcional(nome, /^\d{1,5}$/, 'deve ser um valor em centavos (ex.: 1500)') || padrao);
export const lerFaixas = (s: string): [number, number][] => (s === 'nenhum' ? [] : s.split(',').map((f) => f.split('-').map(Number) as [number, number]));
export const FRETE = {
  // 5 primeiros números do CEP. PR 80000-87999 · SC 88000-89999 · RS 90000-99999 · SP 01000-19999
  gratis: lerFaixas(opcional('FRETE_GRATIS_CEP', /^(nenhum|\d{5}-\d{5}(,\d{5}-\d{5})*)$/, 'deve ser faixas dos 5 primeiros números do CEP (ex.: 80000-87999,88000-89999) ou "nenhum"') || '80000-87999'),
  absorve: centavos('FRETE_ABSORVE_CENTAVOS', 1500),
  reserva: centavos('FRETE_RESERVA_CENTAVOS', 2500), // custo suposto quando o Melhor Envio não responde: não perde a venda
};
export type RegraFrete = typeof FRETE;

export function cobrar(cep: string, custo: number, r: RegraFrete = FRETE): number {
  const n = Number(cep.slice(0, 5));
  return r.gratis.some(([de, ate]) => n >= de && n <= ate) ? 0 : Math.max(0, custo - r.absorve);
}

export type Frete = { centavos: number; custo: number; prazo: number | null; estimado: boolean };
// ponytail: cache em memória por container. Cotação vale 6 h; a estimada, 5 min (para voltar logo à cotação real).
const cache = new Map<string, { ate: number; f: Frete }>();
export async function fretar(cep: string, cfg: ConfigME = MELHOR_ENVIO): Promise<Frete> {
  const c = cache.get(cep);
  if (c && c.ate > Date.now()) return c.f;
  let f: Frete;
  try {
    if (!cfg.token) throw new Error('sem MELHOR_ENVIO_TOKEN');
    const r = await cotar(cfg, { cep, valorCentavos: KIT.precoCentavos, produto: 'kit' }, 6000);
    f = { centavos: cobrar(cep, r.freteCentavos), custo: r.freteCentavos, prazo: r.prazo, estimado: false };
  } catch (e) {
    console.warn(`frete: usei o valor de reserva (${(e as Error).message.slice(0, 120)})`);
    f = { centavos: cobrar(cep, FRETE.reserva), custo: FRETE.reserva, prazo: null, estimado: true };
  }
  if (cache.size > 5000) cache.clear();
  cache.set(cep, { ate: Date.now() + (f.estimado ? 5 * 60_000 : 6 * 3_600_000), f });
  return f;
}
