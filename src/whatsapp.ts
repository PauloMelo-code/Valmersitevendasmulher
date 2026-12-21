import { opcional, URL_API } from './ambiente.ts';
import { ehKit, KIT } from './kit.ts';
import { PAGINAS, type NomePagina } from './pagina.ts';
import type { Pedido } from './pedidos.ts';

// Aviso no WhatsApp do Valmer (Uazapi) quando alguém preenche o /comprar e quando o pagamento confirma.
// Sem UAZAPI_URL, UAZAPI_TOKEN e AVISO_WHATSAPP nada é enviado. O token vai no cabeçalho, nunca na URL.
export const WHATS = {
  base: opcional('UAZAPI_URL', URL_API, 'deve ser https:// (ex.: https://suaconta.uazapi.com)').replace(/\/+$/, ''),
  token: opcional('UAZAPI_TOKEN', /^[\w-]{20,}$/, 'deve ser o token da instância, sem espaço', true),
  para: opcional('AVISO_WHATSAPP', /^\d{12,13}(,\d{12,13})*$/, 'deve ser o número com DDI e DDD, só dígitos (ex.: 5544991595998); vários separados por vírgula'),
};
export type ConfigWhats = typeof WHATS;
export const whatsLigado = (c: ConfigWhats = WHATS) => !!(c.base && c.token && c.para);

type Dados = Pick<Pedido, 'orderNsu' | 'pagina' | 'nome' | 'email' | 'telefone' | 'cpf' | 'cep' | 'rua' | 'numero' | 'complemento' | 'bairro' | 'cidade' | 'uf'
  | 'valorCentavos' | 'valorPagoCentavos' | 'metodo' | 'parcelas' | 'campanha' | 'conteudo'> & Partial<Pick<Pedido, 'produto' | 'freteCentavos'>>;

const brl = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const fone = (t: string) => (t.length === 11 ? `(${t.slice(0, 2)}) ${t.slice(2, 7)}-${t.slice(7)}` : t.length === 10 ? `(${t.slice(0, 2)}) ${t.slice(2, 6)}-${t.slice(6)}` : t);
// CPF mascarado: contato e envio não precisam dele, e a nota fiscal sai sozinha pelo Bling.
const cpf = (c: string) => (c.length === 11 ? `${c.slice(0, 3)}.***.***-${c.slice(9)}` : '');

export function textoAviso(p: Dados, tipo: 'novo' | 'pago'): string {
  const pagina = p.pagina in PAGINAS ? PAGINAS[p.pagina as NomePagina].nome : p.pagina;
  const valor = tipo === 'pago'
    ? `${brl(p.valorPagoCentavos ?? p.valorCentavos)}${p.metodo ? ` · ${p.metodo === 'pix' ? 'Pix' : p.metodo === 'credit_card' ? 'cartão' : p.metodo}` : ''}${p.parcelas && p.parcelas > 1 ? ` ${p.parcelas}x` : ''}`
    : brl(p.valorCentavos);
  const origem = [p.campanha, p.conteudo].filter(Boolean).join(' · ');
  return [
    tipo === 'pago' ? '✅ *Venda confirmada!*' : '🛒 *Pedido novo: preencheu os dados e foi para o pagamento*',
    `Pedido ${p.orderNsu} · ${valor}`,
    ...(ehKit(p) ? [`📚 *${KIT.nome}*: 2 livros · frete cobrado ${brl(p.freteCentavos ?? 0)}`, `✍️ Dedicatória para: ${p.nome}`] : []),
    `${pagina}${origem ? ` · anúncio: ${origem}` : ''}`,
    '',
    '*Cliente*',
    p.nome,
    `WhatsApp: ${fone(p.telefone)} · https://wa.me/55${p.telefone}`,
    `E-mail: ${p.email}`,
    ...(cpf(p.cpf) ? [`CPF: ${cpf(p.cpf)}`] : []),
    '',
    '*Entrega*',
    `${p.rua}, ${p.numero}${p.complemento ? ` · ${p.complemento}` : ''}`,
    `${p.bairro} · ${p.cidade}/${p.uf} · CEP ${p.cep.replace(/^(\d{5})(\d{3})$/, '$1-$2')}`,
    '',
    tipo === 'pago' && ehKit(p) ? 'Separe os 2 livros e escreva a dedicatória. O envio é no dia seguinte: acompanhe no painel, em Pedidos.'
      : tipo === 'pago'
      ? 'O acesso às aulas segue por e-mail e o envio do livro anda sozinho (nota e etiqueta). Acompanhe no painel, em Pedidos.'
      : 'Ainda não pagou. Se não aparecer a venda em algumas horas, vale chamar no WhatsApp.',
  ].join('\n');
}

// Devolve '' se a Uazapi aceitou todos os números, ou a mensagem do erro.
export async function avisarWhats(texto: string, c: ConfigWhats = WHATS): Promise<string> {
  if (!whatsLigado(c)) return '';
  const erros: string[] = [];
  for (const numero of c.para.split(',')) {
    try {
      const r = await fetch(`${c.base}/send/text`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', token: c.token }, signal: AbortSignal.timeout(10_000),
        body: JSON.stringify({ number: numero, text: texto.slice(0, 4096), linkPreview: false }),
      });
      if (!r.ok) erros.push(`Uazapi HTTP ${r.status} para ${numero.slice(0, 4)}…${numero.slice(-2)}`);
    } catch (e) {
      erros.push(`Uazapi sem resposta: ${(e as Error).name}`);
    }
  }
  return erros.join('; ');
}
