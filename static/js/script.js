/* ==========================================================================
   script.js — 3 coisas pequenas (o site funciona sem JavaScript também):
   1. O celular do topo: rola cada site e passa para o próximo
   2. Mostrar a barra do WhatsApp no celular quando o botão do topo sai da tela
   3. Trocar a imagem grande dos projetos ao clicar nas miniaturas
   ========================================================================== */


/* 1. O CELULAR QUE PASSA PELOS SITES --------------------------------- */
// Cada site é uma imagem da página inteira. O celular:
//   espera um pouco no topo -> rola até o fim -> espera -> troca para o próximo site.
// A troca: o site antigo some rápido e o novo aparece com um leve zoom.
// (Só opacidade e transform: desfoque numa imagem tão alta pesava no celular.)
const vitrine = document.querySelector("[data-vitrine]");

if (vitrine) {
  const tela = vitrine.querySelector(".celular__tela");
  const paginas = [...vitrine.querySelectorAll(".celular__pagina")];
  const legenda = vitrine.querySelector("[data-vitrine-legenda]");
  const pontos = [...vitrine.querySelectorAll(".vitrine__ponto")];
  const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const ESPERA_TOPO = 1400;   // ms parado no topo de cada site
  const ESPERA_FIM = 1600;    // ms parado no fim antes de trocar
  const VELOCIDADE = 75;      // pixels por segundo na rolagem
  const suave = "cubic-bezier(0.45, 0, 0.55, 1)";   // começa e termina devagar
  const saida = "cubic-bezier(0.23, 1, 0.32, 1)";   // rápida no começo

  let atual = 0;
  let rolagem = null;      // a animação de rolagem que está rodando
  let pausado = false;

  // Rola o site "i" do topo até o fim e, quando acabar, passa para o próximo
  // Prepara a próxima imagem numa camada própria antes da troca (evita engasgo na hora de trocar)
  function prepararProxima(i) {
    const k = (i + 1) % paginas.length;
    paginas.forEach((p, n) => p.classList.toggle("proxima", n === k && n !== i));
  }

  async function rolar(i) {
    prepararProxima(i);
    const img = paginas[i];
    await img.decode().catch(() => {});            // espera a imagem carregar
    if (i !== atual) return;                       // trocaram enquanto carregava

    const distancia = Math.max(0, img.offsetHeight - tela.clientHeight);
    const tempoRolando = reduzir ? 0 : Math.min(26000, Math.max(3000, (distancia / VELOCIDADE) * 1000));
    const total = ESPERA_TOPO + tempoRolando + (reduzir ? 3600 : ESPERA_FIM);
    const fim = reduzir ? 0 : -distancia;

    // "offset" diz em que ponto (0 a 1) do tempo total cada etapa acontece
    rolagem = img.animate(
      [
        { transform: "translateY(0)", offset: 0 },
        { transform: "translateY(0)", offset: ESPERA_TOPO / total, easing: suave },
        { transform: `translateY(${fim}px)`, offset: (ESPERA_TOPO + tempoRolando) / total },
        { transform: `translateY(${fim}px)`, offset: 1 },
      ],
      { duration: total, fill: "forwards" }
    );
    if (pausado) rolagem.pause();
    rolagem.onfinish = () => mostrar((atual + 1) % paginas.length);
  }

  // Troca do site que está aparecendo para o site "j"
  function mostrar(j) {
    const antiga = paginas[atual];
    const nova = paginas[j];
    if (rolagem) rolagem.onfinish = null;

    if (antiga !== nova) {
      // a antiga sai rápido (280 ms) e só depois volta para o topo, invisível
      const saindo = antiga.animate(
        [{ opacity: 1 }, { opacity: 0 }],
        { duration: reduzir ? 200 : 280, easing: "ease-out", fill: "forwards" }
      );
      saindo.onfinish = () => {
        antiga.classList.remove("atual");
        antiga.getAnimations().forEach((a) => a.cancel());
      };

      // a nova entra um pouco mais devagar (450 ms), sobrepondo a saída
      nova.getAnimations().forEach((a) => a.cancel());
      nova.classList.add("atual");
      nova.animate(
        reduzir
          ? [{ opacity: 0 }, { opacity: 1 }]
          : [
              { opacity: 0, transform: "scale(1.04)" },
              { opacity: 1, transform: "scale(1)" },
            ],
        { duration: reduzir ? 200 : 450, easing: saida }
      );
    }

    atual = j;
    if (legenda) {
      legenda.textContent = nova.dataset.legenda;
      legenda.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: "ease-out" });
    }
    pontos.forEach((p, k) => p.toggleAttribute("aria-current", k === j));
    if (pontos[j]) pontos[j].setAttribute("aria-current", "true");

    // começa a rolar depois que a entrada terminou
    setTimeout(() => { if (atual === j) rolar(j); }, reduzir ? 200 : 450);
  }

  // Pausar e continuar (mouse em cima, dedo encostando, aba escondida, fora da tela)
  function pausar(sim) {
    pausado = sim;
    if (!rolagem) return;
    sim ? rolagem.pause() : rolagem.play();
  }
  const celular = vitrine.querySelector(".celular");
  celular.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") pausar(true); });
  celular.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") pausar(false); });
  celular.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") pausar(!pausado); });
  document.addEventListener("visibilitychange", () => pausar(document.hidden));
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([item]) => pausar(!item.isIntersecting)).observe(vitrine);
  }

  // Clicar num tracinho pula direto para aquele site
  pontos.forEach((ponto, k) => ponto.addEventListener("click", () => {
    if (rolagem) { rolagem.onfinish = null; rolagem.cancel(); }
    pausado = false;
    if (k === atual) rolar(k);   // mesmo site: recomeça do topo
    else mostrar(k);
  }));

  rolar(0);
}


/* 2. BARRA DO WHATSAPP NO CELULAR -------------------------------------- */
const barra = document.querySelector("[data-barra-whats]");
const acoesDoTopo = document.querySelector("[data-observa-inicio]");
const contato = document.querySelector("#contato");

if (barra && acoesDoTopo && "IntersectionObserver" in window) {
  // Guardamos se cada área está aparecendo na tela
  let topoVisivel = true;
  let contatoVisivel = false;

  const atualizar = () => {
    // Mostra a barra quando o botão do topo não está na tela
    // e esconde no final, onde o botão grande de contato já aparece.
    barra.classList.toggle("visivel", !topoVisivel && !contatoVisivel);
  };

  // IntersectionObserver avisa quando um elemento entra ou sai da tela
  new IntersectionObserver(([item]) => {
    topoVisivel = item.isIntersecting;
    atualizar();
  }).observe(acoesDoTopo);

  if (contato) {
    new IntersectionObserver(([item]) => {
      contatoVisivel = item.isIntersecting;
      atualizar();
    }).observe(contato);
  }
}


/* 3. GALERIA DOS PROJETOS ---------------------------------------------- */
// Clicar numa miniatura troca a imagem grande da janela do mesmo projeto.
document.querySelectorAll(".galeria").forEach((galeria) => {
  const imagem = galeria.closest(".destaque__midia").querySelector(".janela__imagem");
  if (!imagem) return;

  galeria.addEventListener("click", (evento) => {
    const item = evento.target.closest(".galeria__item");
    if (!item) return;
    evento.preventDefault(); // não abre a imagem em outra página

    // marca a miniatura escolhida
    galeria.querySelectorAll(".galeria__item").forEach((el) => el.removeAttribute("aria-current"));
    item.setAttribute("aria-current", "true");

    // carrega a imagem nova antes de trocar (evita "piscar" em branco)
    const nova = new Image();
    nova.src = item.dataset.imagem;
    nova.decode().catch(() => {}).then(() => {
      imagem.src = item.dataset.imagem;
      imagem.alt = item.dataset.legenda;
      // troca suave só com opacidade e um zoom mínimo (leve para qualquer celular)
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        imagem.animate(
          [{ opacity: 0.4, transform: "scale(1.015)" }, { opacity: 1, transform: "scale(1)" }],
          { duration: 260, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
        );
      }
    });
  });
});
