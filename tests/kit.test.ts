import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import pg from 'pg';

// Combo Crescimento e Performance (kit): regra do frete e compra de ponta a ponta, com InfinitePay e Melhor Envio falsos.
// Banco próprio (pagina_vendas_kit_teste): este arquivo roda ao mesmo tempo que o fluxo.test.ts e um não pode mexer nos pedidos do outro.
const pular = process.env.DATABASE_URL ? false : 'DATABASE_URL não definida (este teste precisa do Postgres local)';
Object.assign(process.env, { PAGINA: 'geral', INFINITEPAY_HANDLE: 'teste-local', MELHOR_ENVIO_TOKEN: 'token-de-teste-1234567890', SITE_URL: 'http://localhost:3999' });

const avisos: unknown[] = [], links: any[] = [], cotacoes: any[] = [], valores = new Map<string, number>();
let precoME: string | null = '33.66';
async function falso(responder: (caminho: string, corpo: any) => [number, unknown]) {
  const s = http.createServer(async (req, res) => {
    let cru = '';
    for await (const c of req) cru += c;
    const [st, corpo] = responder(req.url ?? '', cru ? JSON.parse(cru) : {});
    res.writeHead(st, { 'Content-Type': 'application/json' }).end(JSON.stringify(corpo));
  });
  await new Promise<void>((ok) => s.listen(0, '127.0.0.1', ok));
  return { s, url: `http://127.0.0.1:${(s.address() as AddressInfo).port}` };
}

async function preparar() {
  const url = new URL(process.env.DATABASE_URL!), adm = new pg.Client({ connectionString: url.href });
  await adm.connect();
  await adm.query('create database pagina_vendas_kit_teste').catch((e: { code?: string }) => { if (e.code !== '42P04') throw e; }); // 42P04 = já existe
  await adm.end();
  url.pathname = '/pagina_vendas_kit_teste';
  const ip = await falso((c, b) => {
    if (c === '/links') { links.push(b); return [200, { url: `https://pagar.exemplo/${b.order_nsu}` }]; }
    return [200, { success: true, paid: true, amount: valores.get(b.order_nsu), paid_amount: valores.get(b.order_nsu), installments: 1, capture_method: 'pix' }];
  });
  const me = await falso((_, b) => { cotacoes.push(b); return precoME ? [200, [{ id: 1, custom_price: precoME, custom_delivery_time: 9 }, { id: 2, custom_price: '66.49' }]] : [500, { message: 'fora do ar' }]; });
  const lider = await falso((_, b) => { avisos.push(b); return [200, {}]; });
  Object.assign(process.env, { DATABASE_URL: url.href, INFINITEPAY_API_URL: ip.url, MELHOR_ENVIO_API_URL: me.url, LIDER_WEBHOOK_URL: `${lider.url}/aviso`, LIDER_WEBHOOK_SEGREDO: 'segredo-de-teste-com-mais-de-32-caracteres!' });
  const { KIT } = await import('../src/kit.ts');
  KIT.ate = null; // o teste não pode vencer junto com a oferta
  const db = await import('../src/db.ts'), pedidos = await import('../src/pedidos.ts'), { rotaCheckout } = await import('../src/checkout.ts');
  await db.migrar();
  const app = http.createServer(async (req, res) => { if (!(await rotaCheckout(req, res, new URL(req.url ?? '/', 'http://x')))) res.writeHead(404).end(); });
  await new Promise<void>((ok) => app.listen(0, '127.0.0.1', ok));
  const fechar = async () => { for (const s of [app, ip.s, me.s, lider.s]) { s.closeAllConnections(); s.close(); } await db.pool.end(); };
  return { base: `http://127.0.0.1:${(app.address() as AddressInfo).port}`, pedidos, KIT, fechar };
}
let m: Awaited<ReturnType<typeof preparar>>;
before(async () => { if (!pular) m = await preparar(); });
after(async () => { if (m) await m.fechar(); });

const FORM = {
  produto: 'kit', nome: 'Maria da Silva', email: 'maria@teste.local', celular: '(44) 99999-8888', cpf: '529.982.247-25', cep: '40010-000', rua: 'Rua Chile', numero: '10',
  complemento: '', bairro: 'Centro', cidade: 'Salvador', uf: 'BA', cupom: 'PALESTRA',
};
let ip = 0;
const enviar = (extra: Record<string, string>) => fetch(`${m.base}/comprar`, { method: 'POST', redirect: 'manual', body: new URLSearchParams({ ...FORM, ...extra }), headers: { 'x-forwarded-for': `10.1.0.${++ip}` } });
const frete = (cep: unknown) => fetch(`${m.base}/api/frete`, { method: 'POST', body: JSON.stringify({ cep }) });

test('regra: grátis na faixa de CEP; fora dela a editora absorve até R$ 15 e o comprador paga o resto', async () => {
  const { cobrar, lerFaixas } = await import('../src/frete.ts');
  const r = { gratis: lerFaixas('80000-87999'), absorve: 1500, reserva: 2500 };
  assert.equal(cobrar('80010000', 1998, r), 0);
  assert.equal(cobrar('87999999', 9999, r), 0, 'fim da faixa entra');
  assert.equal(cobrar('88010000', 2271, r), 771, 'SC já está fora');
  assert.equal(cobrar('40010000', 3366, r), 1866);
  assert.equal(cobrar('01001000', 1200, r), 0, 'frete menor que o absorvido não vira desconto');
  assert.deepEqual(lerFaixas('nenhum'), []);
});

test('nota, etiqueta e cobrança separam a mercadoria do frete', async () => {
  const { corpoLink, INFINITEPAY } = await import('../src/infinitepay.ts'), { corpoCotacao } = await import('../src/melhorenvio.ts');
  const p = { orderNsu: 'LI-ABCDEFGH23', produto: 'kit', valorCentavos: 12566, freteCentavos: 1866, nome: 'Maria da Silva', email: 'm@x.com', telefone: '44999998888', cep: '40010000', rua: 'Rua Chile', numero: '10', complemento: null, bairro: 'Centro', cidade: 'Salvador', uf: 'BA' };
  const itens = corpoLink(INFINITEPAY, p).items as { price: number }[];
  assert.deepEqual(itens.map((i) => i.price), [10700, 1866]);
  const c = corpoCotacao(p).products[0]!;
  assert.equal(c.insurance_value, 107);
  assert.equal(c.weight, 0.8);
});

test('kit fecha no fim do prazo e devolve a página inicial ao Programa', async () => {
  const { kitAberto, KIT, paginaInicial } = await import('../src/kit.ts');
  const antes = KIT.ate;
  KIT.ate = '2026-12-27T23:59:59-03:00';
  assert.ok(kitAberto(Date.parse('2026-12-27T23:59:58-03:00')) && !kitAberto(Date.parse('2026-12-28T00:00:00-03:00')));
  assert.equal(paginaInicial(Date.parse('2026-12-27T23:59:58-03:00')), '/kit.html');
  assert.equal(paginaInicial(Date.parse('2026-12-28T00:00:00-03:00')), '/index.html');
  KIT.ate = antes;
});

test('kit sem prazo fica aberto e a página não anuncia data nem escassez vencida', async () => {
  const { kitAberto, KIT, paginaInicial } = await import('../src/kit.ts');
  const antes = KIT.ate;
  KIT.ate = null;
  assert.ok(kitAberto(Date.parse('2027-06-01T00:00:00-03:00')));
  assert.equal(paginaInicial(), '/kit.html');
  KIT.ate = antes;
  if (!antes) assert.doesNotMatch(fs.readFileSync('paginas/geral/kit.html', 'utf8'), /27\/12|27 de dezembro|lote limitado|relogio|class="[^"]*prazo/i);
});

test('/api/frete: valor, total e CEP inválido', { skip: pular }, async () => {
  const j = await (await frete('40010-000')).json() as { centavos: number; total: string; html: string };
  assert.equal(j.centavos, 1866);
  assert.match(j.total, /125,66/);
  assert.match(j.html, /9 dias úteis/);
  assert.equal(((await (await frete('80010000')).json()) as { centavos: number }).centavos, 0);
  assert.equal((await frete('123')).status, 400);
  assert.equal((await frete({ $ne: 1 })).status, 400);
});

test('compra: frete adulterado volta para conferir; o certo cobra kit + frete e não libera as aulas', { skip: pular }, async () => {
  for (const f of ['', '0', '1']) {
    const r = await enviar({ frete: f });
    assert.equal(r.status, 422);
    const pg = await r.text();
    assert.match(pg, /Frete calculado para o seu CEP/);
    assert.match(pg, /name="frete" value="1866"/);
  }
  assert.equal(links.length, 0, 'nada vai ao pagamento sem o frete conferido');

  const r = await enviar({ frete: '1866' });
  assert.equal(r.status, 303);
  const nsu = (r.headers.get('location') ?? '').split('/').pop()!;
  let p = await m.pedidos.porNsu(nsu);
  assert.deepEqual([p?.produto, p?.valorCentavos, p?.freteCentavos, p?.acessoStatus], ['kit', 12566, 1866, 'DESLIGADO'], 'cupom do programa não vale no kit');
  assert.ok((await m.pedidos.historicoDe(p!.id)).some((h) => h.acao === 'frete do kit'));

  valores.set(nsu, 12566);
  await fetch(`${m.base}/api/infinitepay/webhook`, { method: 'POST', body: JSON.stringify({ order_nsu: nsu, transaction_nsu: `tx-${nsu}`, invoice_slug: `sl-${nsu}` }) });
  for (let i = 0; i < 60 && p?.status === 'AGUARDANDO_PAGAMENTO'; i++) { await new Promise((ok) => setTimeout(ok, 50)); p = await m.pedidos.porNsu(nsu); }
  assert.equal(p?.status, 'PAGO');
  assert.equal(p!.envioPrevistoEm!.getTime() - p!.pagoEm!.getTime(), 86_400_000, 'kit sai em 1 dia, não em 8');
  const pg = await (await fetch(`${m.base}/obrigado?order_nsu=${nsu}`)).text();
  assert.match(pg, /Combo Crescimento e Performance/);
  assert.doesNotMatch(pg, /Líder na Prática/);
  await new Promise((ok) => setTimeout(ok, 150));
  assert.equal(avisos.length, 0, 'sem aviso de acesso às aulas');
});

test('Melhor Envio fora do ar: usa a reserva e a venda continua', { skip: pular }, async () => {
  precoME = null;
  const j = await (await frete('69005000')).json() as { centavos: number };
  assert.equal(j.centavos, 1000);
  assert.equal((await enviar({ cep: '69005-000', uf: 'AM', cidade: 'Manaus', frete: '1000' })).status, 303);
  precoME = '33.66';
});

test('prazo vencido: /kit e /comprar mandam para a página principal e o POST é recusado', { skip: pular }, async () => {
  const antes = m.KIT.ate;
  m.KIT.ate = '2026-01-01T00:00:00-03:00';
  try {
    for (const c of ['/kit', '/comprar?produto=kit']) assert.equal((await fetch(m.base + c, { redirect: 'manual' })).headers.get('location'), '/');
    assert.equal((await enviar({ frete: '1866' })).status, 410);
    assert.equal((await frete('40010000')).status, 404);
  } finally { m.KIT.ate = antes; }
});

test('programa continua com frete grátis e preço próprio', { skip: pular }, async () => {
  const pg = await (await fetch(`${m.base}/comprar`)).text();
  assert.match(pg, /Frete para todo o Brasil/);
  assert.doesNotMatch(pg, /name="produto"/);
  const r = await enviar({ produto: '', cupom: '' });
  assert.equal(r.status, 303);
  const p = await m.pedidos.porNsu((r.headers.get('location') ?? '').split('/').pop()!);
  assert.deepEqual([p?.produto, p?.valorCentavos, p?.freteCentavos], ['programa', 12700, 0]);
});
