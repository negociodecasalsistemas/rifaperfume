// Gera as imagens (relatório e rifa) em canvas
const COR = { roxo: "#e8b24a", txt: "#f7ead0", cinza: "#c3b29a", fundo: "#221d1a", pago: "#2f9467", res: "#6f625a", card: "#332b26", escuro: "#2a1704" };
const L = 1080;

// todas as imagens são quadradas (1:1): desenha em 1080 e salva em 2160 para ficar nítida
const ESCALA = 2;
function tela() {
  const c = document.createElement("canvas");
  c.width = c.height = L * ESCALA;
  const g = c.getContext("2d");
  g.scale(ESCALA, ESCALA);
  g.imageSmoothingQuality = "high";
  g.fillStyle = COR.fundo; g.fillRect(0, 0, L, L);
  g.textBaseline = "middle";
  return [c, g];
}
function texto(g, t, x, y, tam, cor = COR.txt, alinhar = "left", peso = 400, max) {
  g.font = `${peso} ${tam}px system-ui, -apple-system, Roboto, sans-serif`;
  g.fillStyle = cor; g.textAlign = alinhar;
  t = String(t);
  if (max && g.measureText(t).width > max) {
    while (t && g.measureText(t + "…").width > max) t = t.slice(0, -1);
    t += "…";
  }
  g.fillText(t, x, y);
}
function caixa(g, x, y, w, h, cor, r = 24) {
  g.fillStyle = cor; g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
  g.fill();
}
const png = (c) => new Promise((ok, erro) => c.toBlob((b) => (b ? ok(b) : erro(new Error("imagem"))), "image/png"));
const agora = () => new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

// relatório: apenas a lista, em fundo claro (os totais ficam só no painel)
export function imagemRelatorio({ titulo, linhas }) {
  const [c, g] = tela();
  const R = { fundo: "#f3ede2", linha: "#fffaf0", linha2: "#ece3d2", txt: "#2a1d12", ouro: "#8a5708", cinza: "#66584a" };
  g.fillStyle = R.fundo; g.fillRect(0, 0, L, L);
  texto(g, titulo, L / 2, 40, 36, R.txt, "center", 800, 1000);
  texto(g, "Relatório · " + agora(), L / 2, 74, 18, R.cinza, "center");
  const topo = 100, base = 1056;
  if (!linhas.length) texto(g, "Nenhum número escolhido ainda.", L / 2, 560, 30, R.cinza, "center");
  // a lista se ajusta ao quadrado: 1 coluna se for curta, 2 se for longa
  const colunas = linhas.length > 18 ? 2 : 1, porColuna = Math.ceil(linhas.length / colunas) || 1;
  const passo = Math.min(44, (base - topo) / porColuna), w = colunas === 1 ? 1020 : 504;
  const letra = Math.min(22, passo * 0.72);
  linhas.forEach((l, i) => {
    const x = 30 + Math.floor(i / porColuna) * 516, y = topo + (i % porColuna) * passo, m = y + passo / 2;
    caixa(g, x, y + 1, w, passo - 2, i % 2 ? R.linha2 : R.linha, Math.min(8, passo / 3));
    texto(g, l.n, x + 12, m, letra, R.ouro, "left", 800);
    texto(g, l.nome, x + 12 + letra * 2.3, m, letra, R.txt, "left", 400, w * 0.46);
    texto(g, l.telefone, x + w - 14, m, letra, R.txt, "right");
    if (!l.pago) { // quem escolheu mas ainda não pagou
      const tam = letra * 0.78, fim = x + w - 14 - g.measureText(l.telefone).width - 14;
      g.font = `700 ${tam}px system-ui, -apple-system, Roboto, sans-serif`;
      const larg = g.measureText("Não pagou").width + tam * 1.1;
      caixa(g, fim - larg, m - tam * 0.8, larg, tam * 1.6, "#b4472f", tam * 0.8);
      texto(g, "Não pagou", fim - larg / 2, m + 1, tam, "#fff", "center", 700);
    }
  });
  return png(c);
}

// cores da imagem da rifa (fundo claro)
const CLARO = { fundo: "#f3ede2", txt: "#2a1d12", ouro: "#8a5708", cinza: "#66584a", borda: "#8f7a5e" };

// bolinha: branca quando livre, âmbar com líquido e brilho quando confirmada
function bolinha(g, x, y, r, cheia) {
  const cor = g.createRadialGradient(x, y + r * 0.7, 0, x, y + r * 0.7, r * 1.8);
  (cheia ? [[0, "#ffd873"], [0.5, "#e59a22"], [1, "#8a4a0c"]] : [[0, "#ffffff"], [0.6, "#fbf7f0"], [1, "#ddd3c4"]])
    .forEach(([p, v]) => cor.addColorStop(p, v));
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = cor; g.fill();
  if (!cheia) { g.lineWidth = r * 0.08; g.strokeStyle = CLARO.borda; g.stroke(); } // contorno separa do fundo claro
  g.beginPath(); g.ellipse(x - r * 0.36, y - r * 0.55, r * 0.28, r * 0.16, -0.6, 0, Math.PI * 2);
  g.fillStyle = cheia ? "rgba(255,255,255,.75)" : "#fff"; g.fill();
}

// QR code do site; se a biblioteca não carregar, a imagem sai sem ele
async function qrcode(g, link, x, y, lado) {
  try {
    const { default: criar } = await import("https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm");
    const qr = criar(0, "M");
    qr.addData(link); qr.make();
    const n = qr.getModuleCount(), m = Math.floor((lado * ESCALA) / (n + 4)) / ESCALA; // módulos em pixels inteiros
    const ini = (lado - n * m) / 2;
    caixa(g, x, y, lado, lado, "#fff", 14);
    g.fillStyle = "#1c0f02";
    for (let l = 0; l < n; l++)
      for (let k = 0; k < n; k++)
        if (qr.isDark(l, k)) g.fillRect(x + Math.round((ini + k * m) * ESCALA) / ESCALA, y + Math.round((ini + l * m) * ESCALA) / ESCALA, m, m);
  } catch (e) {
    console.error(e);
  }
}

export async function imagemRifa({ titulo, preco, status, foto, link, sorteio }) {
  const [c, g] = tela();
  g.fillStyle = CLARO.fundo; g.fillRect(0, 0, L, L);
  const serifa = (t, x, y, tam, cor, alinhar, max) => {
    g.font = `400 ${tam}px Georgia, "Times New Roman", serif`;
    g.fillStyle = cor; g.textAlign = alinhar; g.fillText(t, x, y, max);
  };
  let x0 = L / 2, max = 900;
  const alinhar = "center";
  if (foto) {
    const h = 210, w = h * foto.naturalWidth / foto.naturalHeight;
    g.drawImage(foto, 110, 30, w, h);
    x0 = (110 + w + 799) / 2; max = 799 - (110 + w) - 40; // centro entre a foto e o QR
  }
  serifa(titulo, x0, 70, 58, CLARO.txt, alinhar, max);
  serifa(preco ? preco + " por número" : "", x0, 134, 38, CLARO.ouro, alinhar, max);
  texto(g, "Sorteio: " + sorteio, x0, 182, 28, CLARO.txt, alinhar, 400, max);
  [["Livre", false], ["Reservado", true]].forEach(([t, cheia], i) => {
    const x = x0 - 148 + i * 160;
    bolinha(g, x + 13, 224, 13, cheia);
    texto(g, t, x + 36, 225, 22, CLARO.cinza);
  });
  for (let i = 0; i < 100; i++) {
    const n = String(i).padStart(2, "0"), cheia = status(n) === "pago";
    const x = 135 + (i % 10) * 90, y = 300 + Math.floor(i / 10) * 74;
    bolinha(g, x, y, 34, cheia);
    texto(g, n, x, y + 3, 29, "#2a1704", "center", 700);
  }
  if (link) texto(g, "Escolha o seu: " + link.replace("https://", "").replace(/\/$/, ""), L / 2, 1028, 26, CLARO.ouro, "center", 600, 1020);
  texto(g, "Atualizada em " + agora(), L / 2, 1061, 18, CLARO.cinza, "center");
  if (link) {
    texto(g, "Acesse", 889, 41, 22, CLARO.txt, "center", 700, 180);
    await qrcode(g, link, 799, 60, 180);
    g.lineWidth = 2; g.strokeStyle = CLARO.borda; g.beginPath(); g.roundRect(799, 60, 180, 180, 14); g.stroke();
  }
  return png(c);
}

// vencedor: só nome, número sorteado e parabéns (nunca o telefone)
export function imagemVitoria({ titulo, numero, nome, foto }) {
  const [c, g] = tela();
  const fundo = g.createRadialGradient(L / 2, 430, 40, L / 2, 540, 800);
  fundo.addColorStop(0, "#3b2e20"); fundo.addColorStop(1, "#14100d");
  g.fillStyle = fundo; g.fillRect(0, 0, L, L);
  const ouro = "#e4bc6a", serifa = 'Georgia, "Times New Roman", serif';
  g.strokeStyle = "rgba(228,188,106,.55)"; g.lineWidth = 2; g.strokeRect(40, 40, 1000, 1000);
  const escrever = (t, y, tam, cor, familia = "system-ui, sans-serif", espaco = 0) => {
    g.letterSpacing = espaco + "px";
    g.font = `400 ${tam}px ${familia}`;
    while (g.measureText(t).width > 900 && tam > 24) g.font = `400 ${(tam -= 2)}px ${familia}`;
    g.fillStyle = cor; g.textAlign = "center"; g.fillText(t, L / 2, y);
    g.letterSpacing = "0px";
  };
  escrever(titulo, 105, 28, ouro, undefined, 4);
  escrever("Parabéns", 205, 118, "#f8ecd0", serifa);
  if (foto) {
    const h = 450, w = h * foto.naturalWidth / foto.naturalHeight, x = (L - w) / 2;
    g.drawImage(foto, x, 300, w, h);
    g.strokeStyle = ouro; g.strokeRect(x - 10, 290, w + 20, h + 20);
  }
  escrever(nome, foto ? 845 : 540, 72, "#fff6e0", serifa);
  g.fillStyle = ouro; g.fillRect(L / 2 - 40, foto ? 905 : 620, 80, 2);
  escrever("Número sorteado " + numero, foto ? 960 : 690, 34, ouro, undefined, 2);
  return png(c);
}
