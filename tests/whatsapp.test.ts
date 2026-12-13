import assert from 'node:assert/strict';
import http from 'node:http';
import { test } from 'node:test';
import { avisarWhats, textoAviso } from '../src/whatsapp.ts';

const pedido = {
  orderNsu: 'LI-ABCDEFGH23', pagina: 'geral', nome: 'Maria da Silva', email: 'maria@email.com', telefone: '44999998888', cpf: '52998224725',
  cep: '01310100', rua: 'Av. Paulista', numero: '1000', complemento: 'Apto 12', bairro: 'Bela Vista', cidade: 'São Paulo', uf: 'SP',
  valorCentavos: 12700, valorPagoCentavos: 12700, metodo: 'credit_card', parcelas: 3, campanha: 'carreira', conteudo: 'video-2',
};

test('texto da venda: cliente, link do WhatsApp, endereço e CPF mascarado', () => {
  const t = textoAviso(pedido, 'pago');
  assert.match(t, /Venda confirmada/);
  assert.match(t, /LI-ABCDEFGH23 · R\$\s127,00 · cartão 3x/);
  assert.match(t, /https:\/\/wa\.me\/5544999998888/);
  assert.match(t, /\(44\) 99999-8888/);
  assert.match(t, /Av\. Paulista, 1000 · Apto 12/);
  assert.match(t, /CEP 01310-100/);
  assert.match(t, /CPF: 529\.\*\*\*\.\*\*\*-25/);
  assert.doesNotMatch(t, /52998224725/);
  assert.match(t, /anúncio: carreira · video-2/);
  assert.match(textoAviso(pedido, 'novo'), /Ainda não pagou/);
});

test('envia para cada número com o token no cabeçalho; erro volta como texto', async () => {
  const recebidos: Array<{ token: string | undefined; corpo: { number: string; text: string } }> = [];
  const srv = http.createServer((req, res) => {
    let b = '';
    req.on('data', (c) => (b += c)).on('end', () => {
      const corpo = JSON.parse(b);
      recebidos.push({ token: req.headers.token as string | undefined, corpo });
      res.writeHead(corpo.number.endsWith('99') ? 500 : 200).end('{}');
    });
  });
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(srv.address() as { port: number }).port}`;
  try {
    const cfg = { base, token: 'token-de-teste-com-mais-de-vinte', para: '5544991595998,5544900000099' };
    const erro = await avisarWhats('oi', cfg);
    assert.equal(recebidos.length, 2);
    assert.equal(recebidos[0]!.token, cfg.token);
    assert.deepEqual(recebidos[0]!.corpo, { number: '5544991595998', text: 'oi', linkPreview: false });
    assert.match(erro, /HTTP 500/);
    assert.equal(await avisarWhats('oi', { ...cfg, token: '' }), ''); // desligado: não envia
    assert.equal(recebidos.length, 2);
  } finally {
    srv.close();
  }
});
