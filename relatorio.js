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

export function imagemRelatorio({ titulo, linhas, resumo }) {
  const [c, g] = tela();
  caixa(g, 0, -30, L, 150, COR.roxo, 30);
  texto(g, titulo, L / 2, 45, 44, COR.escuro, "center", 800, 1000);
  texto(g, "Relatório · " + agora(), L / 2, 92, 22, COR.escuro, "center");
  resumo.forEach(([rotulo, valor], i) => {
    const x = 30 + (i % 3) * 344, y = 136 + Math.floor(i / 3) * 78;
    caixa(g, x, y, 332, 68, COR.card, 14);
    texto(g, rotulo, x + 166, y + 19, 18, COR.cinza, "center");
    texto(g, valor, x + 166, y + 47, 28, COR.txt, "center", 800, 310);
  });
  if (!linhas.length) texto(g, "Nenhum número escolhido ainda.", L / 2, 600, 30, COR.cinza, "center");
  // a lista se ajusta ao quadrado: 1 coluna se for curta, 2 se for longa
  const colunas = linhas.length > 18 ? 2 : 1, porColuna = Math.ceil(linhas.length / colunas);
  const passo = Math.min(44, 750 / porColuna), w = colunas === 1 ? 1020 : 504;
  const letra = Math.min(22, passo * 0.8);
  linhas.forEach((l, i) => {
    const x = 30 + Math.floor(i / porColuna) * 516, y = 305 + (i % porColuna) * passo, m = y + passo / 2;
    caixa(g, x, y + 1, w, passo - 2, COR.card, Math.min(8, passo / 3));
    texto(g, l.n, x + 12, m, letra, COR.roxo, "left", 800);
    texto(g, l.nome, x + 52, m, letra, COR.txt, "left", 400, w * 0.46);
    texto(g, l.telefone, x + w - 52, m, letra, COR.txt, "right");
    g.beginPath(); g.arc(x + w - 22, m, letra * 0.35, 0, Math.PI * 2);
    g.fillStyle = l.pago ? COR.pago : COR.res; g.fill();
  });
  texto(g, "● verde: reservado    ● cinza: aguardando", L / 2, 1066, 18, COR.cinza, "center");
  return png(c);
}

export function imagemRifa({ titulo, preco, status, foto, link, sorteio }) {
  const [c, g] = tela();
  let x0 = L / 2, alinhar = "center", max = 1000;
  if (foto) {
    const h = 270, w = h * foto.naturalWidth / foto.naturalHeight;
    g.drawImage(foto, 30, 24, w, h);
    x0 = 30 + w + 36; alinhar = "left"; max = L - x0 - 30;
  }
  texto(g, titulo, x0, 70, 62, COR.txt, alinhar, 800, max);
  if (preco) texto(g, preco + " por número", x0, 146, 48, COR.roxo, alinhar, 800, max);
  texto(g, "Sorteio: " + sorteio, x0, 208, 36, COR.txt, alinhar, 700, max);
  [["Livre", "#f0a929"], ["Reservado", COR.pago]].forEach(([t, cor], i) => {
    const x = (foto ? x0 : 350) + i * 190;
    g.beginPath(); g.arc(x + 13, 264, 13, 0, Math.PI * 2); g.fillStyle = cor; g.fill();
    texto(g, t, x + 36, 265, 28, COR.cinza);
  });
  for (let i = 0; i < 100; i++) {
    const n = String(i).padStart(2, "0"), s = status(n);
    const x = 33 + (i % 10) * 102, y = 316 + Math.floor(i / 10) * 68;
    caixa(g, x, y, 96, 62, s === "pago" ? COR.pago : s ? COR.res : "#f0a929", 18);
    texto(g, n, x + 48, y + 33, 40, s ? "#fff" : "#1c0f02", "center", 800);
  }
  if (link) texto(g, "Escolha o seu: " + link.replace("https://", "").replace(/\/$/, ""), L / 2, 1022, 32, COR.roxo, "center", 700, 1020);
  texto(g, "Atualizada em " + agora(), L / 2, 1060, 20, COR.cinza, "center");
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
