import { NOME_PAGINA } from './pagina.ts';

// Combo Crescimento e Performance (página /kit do domínio geral): dois livros físicos, sem as aulas, com frete cobrado (frete.ts).
// Reaberto em 29/12/2026 sem prazo (`ate: null`). Com data em `ate`, o servidor fecha a página e o /comprar do kit sozinho.
export type NomeProduto = 'programa' | 'kit';
export const KIT = {
  pagina: 'geral' as string, ate: null as string | null, precoCentavos: 10700,
  nome: 'Combo Crescimento e Performance', descricao: 'Combo Crescimento e Performance: livros Liderança Inteligente e Saúde Mental',
  // ponytail: medida e peso estimados dos 2 livros embalados; pesar o pacote real (o preço dos Correios muda ao passar de 1 kg).
  volume: { width: 16, height: 5, length: 23, weight: 0.8 },
};
export const kitAberto = (agora = Date.now()) => NOME_PAGINA === KIT.pagina && (!KIT.ate || agora <= Date.parse(KIT.ate));
// O kit é a página inicial do domínio geral enquanto estiver aberto; se o prazo vencer, volta a do Programa, sem deploy.
export const paginaInicial = (agora = Date.now()) => (kitAberto(agora) ? '/kit.html' : '/index.html');
export const ehKit = (p: { produto?: string | null }) => p.produto === 'kit';
// valor_centavos é o total cobrado; nota e seguro usam só a mercadoria.
export const semFrete = (p: { valorCentavos: number; freteCentavos?: number }) => p.valorCentavos - (p.freteCentavos ?? 0);
