# Programa Liderança Inteligente · página de vendas

Página estática: HTML, CSS e JavaScript puros, com GSAP e ScrollTrigger via CDN. Sem build.
Oferta única: o **Programa Liderança Inteligente completo por R$ 127, por tempo limitado**. Não há mais a opção de comprar só o livro.

## Estrutura

```
index.html
css/style.css
js/config.js   <- links de checkout, preços e pixel
js/main.js     <- trilhos de arrastar, rastreio, barra fixa, animações
assets/img/    <- imagens .webp
assets/video/  <- depoimento-1.mp4 a depoimento-8.mp4
versao-antes-45-dias/  <- versão anterior, ainda com a Jornada Metanoia
versao-duas-opcoes/    <- versão com "só o livro" (R$ 97) e kit (R$ 147)
versao-quiz/           <- versão com o quiz de inteligência emocional
versao-black-friday/   <- primeira versão, com prazo e contador
```

Testar local: `python3 -m http.server 4173` e abrir `http://localhost:4173/`.

## Ordem da página

Faixa do topo (preço e "por tempo limitado", fixa) → `#inicio` (hero) → `#autoridade` → `#lancamento` (Saúde Mental) → `#para-quem` → `#dor` → `#livro` → `#programa` (o método em três movimentos) → `#mudancas` → `#autor` → `#depoimentos` → `#oferta` (tudo o que vem, soma, preço, garantia) → `#faq` → `#fechamento`, mais a barra fixa no celular.

## Preço e urgência

- "R$ 127" está escrito no HTML em quatro lugares: faixa do topo, hero, oferta e barra fixa. `PRECO` em `js/config.js` só alimenta o valor do `InitiateCheckout`.
- A urgência é o texto "por tempo limitado". Não há contador, porque não existe data de fim definida. Não criar contador falso nem que reinicie por visitante.
- O terceiro movimento do Programa é o treinamento online "45 Dias Para Sua Melhor Versão" (45 aulas, uma missão por dia). Ele substituiu a Jornada Metanoia do Líder, que não aparece mais na página.
- Os valores individuais (R$ 97, R$ 297, R$ 347 e três de R$ 97) somam R$ 1.032. O treinamento "45 Dias Para Sua Melhor Versão" vale R$ 347 (confirmado pelo Valmer). Nunca escrever "de R$ 1.032 por R$ 127".
- Os textos de "Meu método é para quem..." e "Não é para você se..." são exatos (só "durante a Jornada" virou "durante os 45 dias"). Os cinco benefícios de "O que muda depois" foram enviados pelo Valmer; os travessões saíram.
- "222 páginas" e "Metodologia DISC" saíram da página a pedido do Valmer.

## Cores (60 / 20 / 10)

- Azul noite `#0B1A33` no fundo, `#122A4D` nos cartões, `#071328` na oferta e no lançamento.
- Mel `#E3A72F` em títulos de destaque, numerações, ícones, bordas e faixas.
- Terracota `#E0642F` só nos ícones de X.
- Terracota aparece também no selo "por tempo limitado".
- Botões de compra em dourado, por decisão do Valmer (o comando original pedia terracota). A cor sai de `--cta`, `--cta-hover` e `--cta-texto` no topo de `css/style.css`.

## Botões e rastreio

- Botões `.js-buy` ("Quero o Programa completo") vão direto ao checkout e repassam `utm_*`, `fbclid` e `gclid`. `content_category`: `hero`, `oferta`, `fechamento`, `sticky`.
- Enquanto `CHECKOUT_URL` não for preenchido, os botões de fora da oferta rolam até `#oferta`.
- Botões `.js-ir` (faixa do topo, lançamento, método, mudanças) rolam até `#oferta` e registram `cta` com o bloco.
- Pixel (só com consentimento): `PageView`, `ViewContent` ao chegar em `#oferta`, `InitiateCheckout` com `value` 127 e `content_category`.
- Painel próprio (`POST /api/evento`, só no domínio de produção): `view`, `scroll`, `sair`, `cta` e `click`.

## Celular

- "Para quem é", "O que muda depois" e os depoimentos são trilhos de arrastar para o lado (`[data-trilho]`), com bolinhas e um empurrão de convite quando entram na tela. A partir de 700 px viram grade.

## PREENCHER antes de publicar

| Onde | O que falta |
|---|---|
| `js/config.js` | `CHECKOUT_URL` do Programa por R$ 127. Sem ele, os botões de compra não vão ao checkout. |
| `js/config.js` | `GTAG_ID` (opcional) e confirmar o `PIXEL_ID`. |
| Oferta | Parcelamento do preço de R$ 127 (o "12x de R$ 14,70" era do preço de R$ 147 e saiu). |
| Oferta | Data de fim do preço de R$ 127, se houver. Com ela dá para pôr um contador real. |
| Bloco do autor | Confirmar o marco de origem do método: esgotamento de 2019 (em uso) ou corredor do hospital em 2013. |
| Por dentro do livro | Títulos dos capítulos do sumário (há 4), fotos das páginas internas e o PDF do primeiro capítulo. |
| Lançamento | A partir de quando o acesso ao livro digital Saúde Mental é liberado. |
| Depoimentos | São de participantes dos treinamentos, não de leitores do livro. Grafia dos nomes a conferir. |
| `og:image` | Hoje é a capa do livro; o ideal é uma imagem 1200x630. |

## Cuidados

- Não usar `scroll-behavior: smooth` no CSS: quebra os gatilhos do ScrollTrigger.
- As animações respeitam `prefers-reduced-motion`. Sem GSAP, tudo continua visível.
- Depois de 13 de dezembro, revisar o texto "Lançamento nacional · 13 de dezembro".
