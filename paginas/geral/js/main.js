/* Liderança Inteligente · comportamento da página.
   Sem JavaScript ou sem GSAP, o conteúdo, os preços e os botões continuam visíveis. */
(function () {
  "use strict";

  var C = window.LI_CONFIG || {};
  var doc = document, html = doc.documentElement;
  var reduz = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  var ok = function (v) { return !!v && v !== "PREENCHER" && String(v).indexOf("{{") !== 0; };

  /* ---------- checkout: um link por opção, com UTMs, fbclid e gclid ---------- */
  function comUtm(base) {
    try {
      var u = new URL(base, location.href);
      new URLSearchParams(location.search).forEach(function (v, k) { if (/^utm_|^fbclid$|^gclid$/.test(k) && !u.searchParams.has(k)) u.searchParams.set(k, v); });
      return u.toString();
    } catch (e) { return base; }
  }
  if (ok(C.CHECKOUT_URL)) { var destino = comUtm(C.CHECKOUT_URL); $$(".js-buy").forEach(function (a) { a.setAttribute("href", destino); }); }

  /* ---------- rastreio: Pixel e Google Tag só com consentimento (LGPD) + painel próprio ---------- */
  var CHAVE = "lv_consentimento", fila = [];
  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function gravar(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function evento(nomeMeta, nomeGoogle, dados) {
    if (!window.fbq && !window.gtag) { fila.push([nomeMeta, nomeGoogle, dados]); return; }
    if (window.fbq) window.fbq("track", nomeMeta, dados);
    if (window.gtag) window.gtag("event", nomeGoogle, dados);
  }
  function carregarTags() {
    if (ok(C.PIXEL_ID) && !window.fbq) {
      !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, doc, "script", "https://connect.facebook.net/en_US/fbevents.js");
      window.fbq("init", C.PIXEL_ID); window.fbq("track", "PageView");
    }
    if (ok(C.GTAG_ID) && !window.gtag) {
      var s = doc.createElement("script"); s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(C.GTAG_ID); doc.head.appendChild(s);
      window.dataLayer = window.dataLayer || []; window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag("js", new Date()); window.gtag("config", C.GTAG_ID);
    }
    var pend = fila; fila = []; pend.forEach(function (e) { evento(e[0], e[1], e[2]); });
  }
  var aviso;
  function mostrarAviso() {
    if (aviso || (!ok(C.PIXEL_ID) && !ok(C.GTAG_ID))) return;
    aviso = doc.createElement("div");
    aviso.className = "lv-cookies"; aviso.setAttribute("role", "region"); aviso.setAttribute("aria-label", "Preferências de cookies");
    aviso.innerHTML = '<p>Usamos cookies para medir os anúncios desta campanha. Você escolhe. <a href="/privacidade">Política de privacidade</a>.</p>' +
      '<div><button type="button" data-v="recusado">Recusar</button><button type="button" data-v="aceito">Aceitar</button></div>';
    aviso.addEventListener("click", function (e) {
      var v = e.target.getAttribute && e.target.getAttribute("data-v"); if (!v) return;
      gravar(CHAVE, v); aviso.remove(); aviso = null; if (v === "aceito") carregarTags();
    });
    doc.body.appendChild(aviso);
  }
  doc.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest(".js-preferencias");
    if (a) { e.preventDefault(); try { localStorage.removeItem(CHAVE); } catch (er) {} mostrarAviso(); }
  });

  /* Painel próprio fora do localhost: a mesma página pode rodar em outro domínio. */
  var emProducao = !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  var visitante = (function () { var id = ler("lv_id"); if (!id) { id = (Math.random().toString(36).slice(2) + Date.now().toString(36)).slice(0, 24); gravar("lv_id", id); } return id; })();
  var enviados = [];
  function painel(t, extra) {
    var q = new URLSearchParams(location.search);
    var d = { t: t, v: visitante, o: q.get("utm_source"), c: q.get("utm_campaign"), m: q.get("utm_medium"), a: q.get("utm_content"), j: q.get("utm_term"), r: doc.referrer };
    for (var k in d) if (!d[k]) delete d[k];
    for (k in extra) d[k] = extra[k];
    enviados.push(d); window.__li_eventos = enviados;
    if (!emProducao) return;
    var corpo = JSON.stringify(d);
    if (!(navigator.sendBeacon && navigator.sendBeacon("/api/evento", corpo))) fetch("/api/evento", { method: "POST", body: corpo, keepalive: true }).catch(function () {});
  }

  doc.addEventListener("click", function (e) {
    /* botões que levam à escolha da opção */
    var ir = e.target.closest && e.target.closest(".js-ir");
    if (ir) {
      e.preventDefault();
      painel("cta", { b: ir.getAttribute("data-block") });
      $("#oferta").scrollIntoView({ behavior: reduz ? "auto" : "smooth", block: "start" });
      return;
    }
    /* botões de compra: InitiateCheckout com a opção e o valor */
    var a = e.target.closest && e.target.closest(".js-buy");
    if (!a) return;
    var bloco = a.getAttribute("data-block");
    evento("InitiateCheckout", "begin_checkout", { content_name: "Programa Liderança Inteligente", value: C.PRECO, currency: "BRL", content_category: bloco });
    painel("click", { b: bloco });
    if (!ok(a.getAttribute("href"))) {
      /* sem link de checkout: os botões de fora da oferta levam até ela, para a prévia não parecer quebrada */
      e.preventDefault();
      if (bloco !== "oferta") $("#oferta").scrollIntoView({ behavior: reduz ? "auto" : "smooth", block: "start" });
      console.warn("[Liderança Inteligente] Link de checkout não preenchido em js/config.js. Clique no bloco: " + bloco);
    }
  });

  /* ---------- trilhos de arrastar no celular: bolinhas, cartão ativo e um empurrão de convite ---------- */
  function trilhos() {
    var celular = matchMedia("(max-width: 699px)");
    $$("[data-trilho]").forEach(function (t) {
      var cards = $$(":scope > li", t), nav = t.nextElementSibling, dots = nav && $(".trilho-dots", nav);
      if (!dots || !cards.length) return;
      cards.forEach(function () { dots.appendChild(doc.createElement("i")); });
      var pontos = $$("i", dots), ativo = -1, tick = false;
      t.classList.add("vivo");
      function marca() {
        tick = false;
        var meio = t.scrollLeft + t.clientWidth / 2, melhor = 0, dist = Infinity;
        cards.forEach(function (c, n) { var x = Math.abs(c.offsetLeft + c.offsetWidth / 2 - meio); if (x < dist) { dist = x; melhor = n; } });
        if (melhor === ativo) return; ativo = melhor;
        cards.forEach(function (c, n) { c.classList.toggle("ativo", n === melhor); });
        pontos.forEach(function (p, n) { p.classList.toggle("on", n === melhor); });
      }
      t.addEventListener("scroll", function () { if (!tick) { tick = true; requestAnimationFrame(marca); } }, { passive: true });
      marca();
      /* convite: quando o trilho entra na tela, desliza um pouco e volta, uma vez */
      if (!reduz && "IntersectionObserver" in window) {
        var io = new IntersectionObserver(function (es) {
          if (!es[0].isIntersecting || !celular.matches) return;
          io.disconnect();
          setTimeout(function () { t.scrollTo({ left: 90, behavior: "smooth" }); setTimeout(function () { t.scrollTo({ left: 0, behavior: "smooth" }); }, 650); }, 350);
        }, { threshold: .6 });
        io.observe(t);
      }
    });
  }

  function interacoes() {
    /* os cinco ganhos: cada cartão anima quando aparece (no celular, ao arrastar; no desktop, em sequência) */
    var ganhos = $$(".muda-card");
    if (!reduz && "IntersectionObserver" in window) {
      var og = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return;
          var n = ganhos.indexOf(e.target), largo = matchMedia("(min-width: 700px)").matches;
          setTimeout(function () { e.target.classList.add("visto"); }, largo ? n * 160 : 0);
          og.unobserve(e.target);
        });
      }, { threshold: .55 });
      ganhos.forEach(function (g) { og.observe(g); });
    } else ganhos.forEach(function (g) { g.classList.add("visto"); });

    /* FAQ: uma aberta por vez */
    var itens = $$("#faqList .acc-item");
    itens.forEach(function (it, n) {
      var b = $("button", it), p = $(".acc-p", it);
      b.id = "faq-b" + n; p.id = "faq-p" + n; b.setAttribute("aria-controls", p.id); p.setAttribute("role", "region"); p.setAttribute("aria-labelledby", b.id);
      b.addEventListener("click", function () {
        var abrir = !it.classList.contains("aberto");
        itens.forEach(function (o) { o.classList.remove("aberto"); $("button", o).setAttribute("aria-expanded", "false"); });
        if (abrir) { it.classList.add("aberto"); b.setAttribute("aria-expanded", "true"); }
      });
    });

    /* depoimentos: o vídeo só carrega no toque; tocar um pausa os outros */
    var deps = $$(".dep-video");
    deps.forEach(function (d, n) {
      var v = $("video", d), b = $(".dep-play", d);
      b.addEventListener("click", function () {
        v.controls = true; d.classList.add("tocando"); v.play().catch(function () {});
        evento("ViewContent", "video_start", { content_category: "depoimento-" + (n + 1) });
      });
      v.addEventListener("play", function () { deps.forEach(function (o) { if (o !== d) $("video", o).pause(); }); });
    });

    /* barra fixa no celular: aparece depois do hero, some com a oferta na tela */
    var barra = $("#cta-mobile"), heroV = true, ofertaV = false;
    function barraOn() { var on = !heroV && !ofertaV; barra.classList.toggle("on", on); barra.setAttribute("aria-hidden", on ? "false" : "true"); $("a", barra).tabIndex = on ? 0 : -1; }
    if (barra && "IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { heroV = es[0].isIntersecting; barraOn(); }).observe($("#inicio"));
      new IntersectionObserver(function (es) { ofertaV = es[0].isIntersecting; barraOn(); }, { threshold: .05 }).observe($("#oferta"));
    }

    /* ViewContent ao chegar na escolha da opção */
    if ("IntersectionObserver" in window) {
      var visto = false, of = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting || visto) return; visto = true; of.disconnect();
        evento("ViewContent", "view_item", { content_name: "Programa Liderança Inteligente", value: C.PRECO, currency: "BRL", content_category: "oferta" });
      }, { threshold: .05 });
      of.observe($("#oferta"));
    }

    painel("view");
    var marcos = [25, 50, 75, 100], esperando = false;
    function rolou() { esperando = false; var h = html.scrollHeight - innerHeight, p = h > 0 ? scrollY / h * 100 : 100; while (marcos.length && p >= marcos[0] - 1) painel("scroll", { n: marcos.shift() }); }
    addEventListener("scroll", function () { if (!esperando && marcos.length) { esperando = true; setTimeout(rolou, 150); } }, { passive: true });
    var t0 = Date.now(), saiu = false;
    function sair() { if (saiu) return; saiu = true; painel("sair", { n: Math.round((Date.now() - t0) / 1000) }); }
    addEventListener("pagehide", sair);
    doc.addEventListener("visibilitychange", function () { if (doc.visibilityState === "hidden") sair(); });
  }

  /* ---------- animações de rolagem (GSAP + ScrollTrigger) ---------- */
  function animacoes() {
    var gsap = window.gsap, ST = window.ScrollTrigger;
    if (reduz || !gsap || !ST) return;
    gsap.registerPlugin(ST);

    gsap.set("[data-reveal]", { opacity: 0, y: 24 });
    ST.batch("[data-reveal]", { start: "top 90%", once: true, onEnter: function (b) { gsap.to(b, { opacity: 1, y: 0, duration: .6, stagger: .08, ease: "power2.out", overwrite: true }); } });

    /* números de autoridade contam a partir de zero */
    gsap.set($$(".autoridade .num-x"), { opacity: 0 });
    $$("[data-count]").forEach(function (el) {
      var alvo = +el.getAttribute("data-count"), o = { v: 0 };
      el.textContent = "0";
      gsap.to(o, { v: alvo, duration: 1.4, ease: "power2.out", scrollTrigger: { trigger: ".nums", start: "top 92%", once: true },
        onUpdate: function () { el.textContent = Math.round(o.v); },
        onComplete: function () { gsap.to($$(".num-x", el.parentNode), { opacity: 1, duration: .4 }); } });
    });

    /* o livro do lançamento entra girando */
    gsap.from(".lanc-img img", { y: 50, rotate: -8, opacity: 0, duration: .9, ease: "power3.out", scrollTrigger: { trigger: ".lanc-img", start: "top 82%", once: true } });

    /* trilhos: os cartões entram em cascata */
    $$("[data-trilho]").forEach(function (t) {
      if (t.classList.contains("muda-cards")) return; /* nos ganhos, quem anima é o CSS */
      gsap.from($$(":scope > li", t), { y: 30, opacity: 0, duration: .55, stagger: .1, ease: "power2.out", clearProps: "transform,opacity", scrollTrigger: { trigger: t, start: "top 86%", once: true } });
    });

    /* a oferta: os itens entram um a um, a soma sobe até R$ 1.032 e o preço entra por último. Uma vez só. */
    var itens = $$("#itens .item"), total = $("#totalNum"), fill = $("#somaFill"), tv = { v: 0 };
    var revs = $$(".oferta2 .rv"), precoEl = $(".oferta2 .rv-preco strong"), brilho = $(".oferta2 .rv-preco .glow");
    gsap.set(itens, { opacity: 0, x: -18 });
    gsap.set(revs, { opacity: 0 });
    total.textContent = "0"; fill.style.setProperty("--p", 0);
    gsap.timeline({ scrollTrigger: { trigger: "#itens", start: "top 74%", once: true } })
      .to(itens, { opacity: 1, x: 0, duration: .34, stagger: .11, ease: "power2.out" })
      .to(tv, { v: 1032, duration: 1.2, ease: "power1.out", onUpdate: function () { total.textContent = Math.round(tv.v).toLocaleString("pt-BR"); fill.style.setProperty("--p", tv.v / 1032); } }, .1)
      .to(revs, { opacity: 1, duration: .4, stagger: .16 }, "+=.2")
      .fromTo(precoEl, { scale: .6 }, { scale: 1, duration: .7, ease: "back.out(1.8)" }, "<+=.25")
      .fromTo(brilho, { opacity: .95, scale: .3 }, { opacity: 0, scale: 2.6, duration: 1.1, ease: "power2.out" }, "<");

    addEventListener("load", function () { ST.refresh(); });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { ST.refresh(); });
  }

  trilhos();
  interacoes();
  animacoes();

  var escolha = ler(CHAVE);
  if (escolha === "aceito") carregarTags();
  else if (escolha !== "recusado") mostrarAviso();
})();
