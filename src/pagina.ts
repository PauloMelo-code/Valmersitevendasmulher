import { env } from './ambiente.ts';

// Qual página de vendas este deploy serve (variável PAGINA). Mesmo código para todas;
// `pasta` sobrepõe public/ (index.html, llms.txt e imagens próprias).
// `envio` é a frase de entrega do /comprar e do /obrigado. `emMaos`: o livro não vai pelo Melhor Envio
// (a rotina emite a NF-e e para; o painel marca "entregue em mãos"). `trocas`: [de, para] aplicadas ao index.html da pasta.
// `cupons`: código (maiúsculas) → preço final em centavos, sem prazo, aceito só no /comprar desta página.
// `precoCentavos`: preço próprio da página; null = PRECO_CENTAVOS do ambiente (igual ao PRECO de js/config.js).
// `treinamento` e `bonus`: itens do resumo do /comprar e do /obrigado que mudam de uma página para outra.
type Pagina = {
  nome: string; pasta: string | null; slogan: string; foto: string; envio: string; emMaos: boolean;
  prazo: { ate: string; depoisCentavos: number } | null; trocas: readonly (readonly [string, string])[];
  cupons: Readonly<Record<string, number>>; precoCentavos: number | null; treinamento: string; bonus: string | null;
};

const METANOIA = 'Jornada Metanoia do Líder · 45 dias';

const GERAL = {
  nome: 'Página geral', pasta: 'paginas/geral',
  slogan: 'Saber fazer não significa <em>saber liderar.</em>', foto: '/assets/img/valmer-albuquerque.webp',
  envio: 'O livro é enviado no dia seguinte à compra, com frete grátis e código de rastreio por e-mail', emMaos: false,
  // Programa a R$ 127 (05/12/2026), sem prazo: o /comprar cobra este preço, igual ao PRECO de js/config.js (o teste confere).
  // PALESTRA: R$ 97 só para quem está na palestra (14/12/2026), pelo link /comprar?cupom=PALESTRA; a caixa de cupom não aparece para os outros.
  prazo: null, trocas: [], cupons: { PALESTRA: 9700 }, precoCentavos: 12700,
  treinamento: '45 Dias Para Sua Melhor Versão · 45 aulas', bonus: 'Livro digital Saúde Mental: Uma Conversa Necessária',
} as const satisfies Pagina;

const EM_MAOS = 'entregue em mãos pelo Valmer em Maringá';
const REAIS_MARINGA = 97; // pedido do Valmer em 04/12/2026: Maringá a R$ 97 direto, sem cupom

export const PAGINAS = {
  mulheres: {
    nome: 'Campanha mulheres', pasta: null,
    slogan: 'Chegou a vez das mulheres <em>liderarem.</em>', foto: '/img/cinco-mulheres-profissionais-em-um-ambiente-corpor.jpg',
    envio: 'O livro é enviado após 10 dias da compra, com frete grátis e código de rastreio por e-mail', emMaos: false, prazo: null, trocas: [], cupons: {}, precoCentavos: null,
    treinamento: METANOIA, bonus: null,
  },
  geral: GERAL,
  // A página geral ANTERIOR (congelada em paginas/maringa em 05/12/2026, quando a geral virou o Programa a R$ 127),
  // em outro domínio (SITE_URL do serviço), com o livro entregue em mãos no lugar do frete.
  maringa: {
    ...GERAL, nome: 'Página Maringá', pasta: 'paginas/maringa', treinamento: METANOIA, bonus: null,
    envio: `O livro é ${EM_MAOS}`, emMaos: true,
    precoCentavos: REAIS_MARINGA * 100, cupons: {},
    trocas: [
      // Preço: as parcelas da geral (12x de R$ 14,70) são de R$ 147; aqui só "12x". O config.js é comum, então o preço vai por cima dele.
      ['<b>12x de R$ 14,70</b> no cartão', '<b>12x</b> no cartão'],
      ['em até 12x de R$ 14,70 no cartão', 'em até 12x no cartão'],
      ['Menos de R$ 3,30 por dia', `Menos de R$ ${(Math.ceil(REAIS_MARINGA / 45 * 10) / 10).toFixed(2).replace('.', ',')} por dia`],
      ['<script src="js/config.js"></script>', `<script src="js/config.js"></script>
<script>LI_CONFIG.PRECO = ${REAIS_MARINGA};</script>`],
      ['R$ 147', `R$ ${REAIS_MARINGA}`],
      ['Frete grátis · Pix ou cartão · Garantia de 7 dias', 'Entrega em mãos em Maringá · Pix ou cartão · Garantia de 7 dias'],
      ['<h3>Frete para todo o Brasil</h3></div><b>GRÁTIS</b>', '<h3>Entrega em mãos em Maringá</h3></div><b>INCLUÍDA</b>'],
      ['Frete grátis · Acesso por e-mail após a confirmação do pagamento', 'Entrega em mãos em Maringá · Acesso por e-mail após a confirmação do pagamento'],
      ['<h3>No dia seguinte.</h3><p>O livro físico é enviado para a sua casa, com frete grátis.</p>', `<h3>Em mãos.</h3><p>O livro físico é ${EM_MAOS}.</p>`],
      ['Você começa antes mesmo de o livro chegar.', 'Você começa antes mesmo de receber o livro.'],
      ['Quando o livro é enviado?</button></h3><div class="acc-p"><div><p>No dia seguinte à compra, com frete grátis para todo o Brasil.</p>',
        `Como recebo o livro?</button></h3><div class="acc-p"><div><p>O livro é ${EM_MAOS}. O acesso às aulas chega no seu e-mail logo após o pagamento.</p>`],
    ],
  },
} as const satisfies Record<string, Pagina>;

export type NomePagina = keyof typeof PAGINAS;

export function lerPagina(valor = 'mulheres'): Pagina {
  if (!(valor in PAGINAS)) throw new Error(`PAGINA deve ser ${Object.keys(PAGINAS).map((p) => `"${p}"`).join(' ou ')}`);
  return PAGINAS[valor as NomePagina];
}

// Aplica as trocas de texto da página; `faltando` lista as que não acharam o trecho (texto da página mudou).
export function aplicarTrocas(html: string, trocas: Pagina['trocas']): { html: string; faltando: string[] } {
  const faltando: string[] = [];
  for (const [de, para] of trocas) {
    if (html.includes(de)) html = html.replaceAll(de, para);
    else faltando.push(de);
  }
  return { html, faltando };
}

// Pedidos de páginas com entrega em mãos (chave gravada no pedido).
export const PAGINAS_EM_MAOS = Object.entries(PAGINAS).filter(([, p]) => p.emMaos).map(([k]) => k);
export const emMaos = (p: { pagina: string }) => PAGINAS_EM_MAOS.includes(p.pagina);

// Marca gravada em cada visita: é assim que o painel único separa as páginas.
export const NOME_PAGINA = env('PAGINA', 'mulheres').toLowerCase() as NomePagina;
export const PAGINA = lerPagina(NOME_PAGINA);
