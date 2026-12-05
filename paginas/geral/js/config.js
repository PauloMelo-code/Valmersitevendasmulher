/* Programa Liderança Inteligente · configuração da página. */

/* Preço único (R$ 127). Alimenta o valor do InitiateCheckout; o "R$ 127" e o "12x de R$ 12,70" são texto no HTML.
   Quando o preço mudar, altere aqui, no HTML e em src/pagina.ts (precoCentavos da geral), juntos. O teste confere. */
var PRECO = 127;

var LI_CONFIG = {
  PRECO: PRECO,
  CHECKOUT_URL: "/comprar",
  PIXEL_ID: "1181979381174003",
  GTAG_ID: "{{GTAG_ID}}"
};
document.documentElement.classList.add("js");
