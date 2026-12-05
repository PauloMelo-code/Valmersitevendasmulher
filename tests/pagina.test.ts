import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { precoAgora } from '../src/infinitepay.ts';
import { aplicarTrocas, emMaos, lerPagina, PAGINAS } from '../src/pagina.ts';

test('PAGINA aceita só as páginas que existem; padrão é a das mulheres', () => {
  assert.equal(lerPagina(), PAGINAS.mulheres);
  assert.equal(lerPagina('geral'), PAGINAS.geral);
  assert.throws(() => lerPagina('homens'), /PAGINA deve ser/);
});

test('cada página tem os arquivos que o servidor e o login usam', () => {
  for (const p of Object.values(PAGINAS)) {
    const pasta = p.pasta ?? 'public';
    for (const arq of ['index.html', 'llms.txt']) assert.ok(fs.existsSync(`${pasta}/${arq}`), `${pasta}/${arq}`);
    assert.ok(fs.existsSync(`${pasta}${p.foto}`) || fs.existsSync(`public${p.foto}`), `foto do login ${p.foto}`);
    const html = fs.readFileSync(`${pasta}/index.html`, 'utf8');
    // A página geral (refeita pelo Valmer) traz pixel, consentimento e rastreio próprios em js/main.js.
    const marcas = p.pasta ? ['href="/comprar"', 'CNPJ', '/privacidade', 'js/config.js', 'js/main.js']
      : ['{{CHECKOUT_URL}}', '<!--PIXEL-->', '/t.js', '/consentimento.js', '{{EMPRESA_CNPJ}}', '/privacidade'];
    for (const marca of marcas) assert.ok(html.includes(marca), `${pasta}/index.html sem ${marca}`);
    // O livro Liderança Inteligente não tem versão digital; "livro digital" só pode ser o bônus (Saúde Mental) da página que o tem.
    const digital = p.bonus ? /f[ií]sico \+ digital|aut[óo]graf/i : /livro digital|f[ií]sico \+ digital|aut[óo]graf/i;
    assert.ok(!digital.test(html), `${pasta}/index.html ainda promete digital ou autógrafo`);
    assert.ok(!html.includes('R$ 197'), `${pasta}/index.html com o valor antigo`);
    // Nenhum campo "{{...}}" a preencher pode aparecer para o visitante (fora de comentário e dos que o servidor troca).
    const visivel = html.replace(/<!--[\s\S]*?-->/g, '').match(/\{\{(?!CHECKOUT_URL\}\}|EMPRESA_|CONTATO_EMAIL|SITE_URL)[A-Z0-9_]+\}\}/g);
    assert.equal(visivel, null, `${pasta}/index.html com campo a preencher à mostra`);
  }
});

test('página geral: sem prazo, o preço do config.js é o que o /comprar cobra e os botões vão ao /comprar', () => {
  const cfg = fs.readFileSync('paginas/geral/js/config.js', 'utf8');
  const html = fs.readFileSync('paginas/geral/index.html', 'utf8');
  assert.equal(PAGINAS.geral.prazo, null);
  assert.equal(Number(/var PRECO = (\d+);/.exec(cfg)?.[1]) * 100, PAGINAS.geral.precoCentavos);
  assert.equal(precoAgora(null, Date.now(), PAGINAS.geral.precoCentavos), 12700);
  assert.match(cfg, /CHECKOUT_URL: "\/comprar"/);
  // Preço escrito no HTML (faixa, hero, oferta e barra fixa) e parcelas do R$ 127 (12x com juros, pedido do Valmer em 05/12/2026).
  assert.ok(!/R\$ 147|14,70/.test(html), 'sobrou o preço antigo');
  assert.ok(html.includes('12x de R$ 12,70'));
  assert.equal(html.replace(/<!--[\s\S]*?-->/g, '').match(/PREENCHER/g), null, 'link ou campo PREENCHER à mostra');
  assert.ok(!/lider\.lideresdeimpacto\.com\.br/.test(html + cfg), 'endereço fixo quebra a página de Maringá: usar /comprar e {{SITE_URL}}');
  assert.ok(!fs.existsSync('paginas/geral/referencias'), 'referencias/ seria servida ao público');
});

test('Maringá: todas as trocas acham o texto da página dela e não sobra frete nem envio', () => {
  const base = fs.readFileSync(`${PAGINAS.maringa.pasta}/index.html`, 'utf8');
  const { html, faltando } = aplicarTrocas(base, PAGINAS.maringa.trocas);
  assert.deepEqual(faltando, [], 'o texto da página de Maringá mudou: ajustar PAGINAS.maringa.trocas');
  // Só o texto visível: a página nova usa "frete" em nomes de classe (item--frete).
  assert.equal(html.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').match(/frete|enviad|correio|rastreio|sua casa/gi), null);
  assert.ok(html.includes('entregue em mãos pelo Valmer em Maringá'));
  // Preço próprio (R$ 97): nada de R$ 147 nem das parcelas dele, e o config.js recebe o mesmo valor que o /comprar cobra.
  assert.equal(PAGINAS.maringa.precoCentavos, 9700);
  assert.ok(!/R\$ 147|14,70|3,30/.test(html), 'sobrou preço da página geral em Maringá');
  assert.ok(html.includes(`LI_CONFIG.PRECO = ${PAGINAS.maringa.precoCentavos / 100};`));
  assert.ok(html.includes('Menos de R$ 2,20 por dia'));
  assert.equal(precoAgora(null, Date.now(), PAGINAS.maringa.precoCentavos ?? 0), 9700);
  assert.ok(emMaos({ pagina: 'maringa' }) && !emMaos({ pagina: 'geral' }) && !emMaos({ pagina: 'mulheres' }));
});
