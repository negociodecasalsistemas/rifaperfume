// Gera as imagens (relatório e rifa) em canvas
const COR = { roxo: "#e8b24a", txt: "#f7ead0", cinza: "#c3b29a", fundo: "#221d1a", pago: "#2f9467", res: "#6f625a", card: "#332b26", escuro: "#2a1704" };
const L = 1080;

function tela(h) {
  const c = document.createElement("canvas");
  c.width = L; c.height = h;
  const g = c.getContext("2d");
  g.fillStyle = COR.fundo; g.fillRect(0, 0, L, h);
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
  const topo = 520;
  const [c, g] = tela(topo + Math.max(linhas.length, 1) * 76 + 90);
  caixa(g, 0, -30, L, 220, COR.roxo, 30);
  texto(g, titulo, L / 2, 70, 56, COR.escuro, "center", 800, 1000);
  texto(g, "Relatório · " + agora(), L / 2, 135, 30, COR.escuro, "center");
  resumo.forEach(([rotulo, valor], i) => {
    const x = 40 + (i % 3) * 340, y = 215 + Math.floor(i / 3) * 130;
    caixa(g, x, y, 320, 112, COR.card);
    texto(g, rotulo, x + 160, y + 33, 25, COR.cinza, "center");
    texto(g, valor, x + 160, y + 76, 38, COR.txt, "center", 800, 300);
  });
  const cab = topo - 25;
  [["Nº", 60], ["Nome", 160], ["Telefone", 580], ["Situação", 860]].forEach(([t, x]) =>
    texto(g, t, x, cab, 26, COR.cinza, "left", 700));
  if (!linhas.length) texto(g, "Nenhum número escolhido ainda.", L / 2, topo + 40, 30, COR.cinza, "center");
  linhas.forEach((l, i) => {
    const y = topo + i * 76;
    caixa(g, 40, y, 1000, 66, COR.card, 16);
    texto(g, l.n, 60, y + 34, 32, COR.roxo, "left", 800);
    texto(g, l.nome, 160, y + 34, 29, COR.txt, "left", 400, 400);
    texto(g, l.telefone, 580, y + 34, 29);
    caixa(g, 850, y + 12, 170, 42, l.pago ? COR.pago : COR.res, 21);
    texto(g, l.pago ? "Reservado" : "Aguardando", 935, y + 34, 25, "#fff", "center", 700);
  });
  return png(c);
}

export function imagemRifa({ titulo, preco, status, foto, link, sorteio }) {
  const topo = foto ? 1090 : 440;
  const [c, g] = tela(topo + 1180);
  texto(g, titulo, L / 2, 75, 62, COR.txt, "center", 800, 1000);
  if (preco) {
    caixa(g, 190, 120, 700, 90, COR.roxo, 45);
    texto(g, "Apenas " + preco + " por número", L / 2, 167, 46, COR.escuro, "center", 800, 660);
  }
  texto(g, "Sorteio: " + sorteio, L / 2, 245, 38, COR.txt, "center", 700, 1000);
  if (foto) {
    const e = Math.min(700 / foto.naturalWidth, 640 / foto.naturalHeight);
    const w = foto.naturalWidth * e, h = foto.naturalHeight * e;
    caixa(g, (L - w) / 2 - 12, 270, w + 24, h + 24, "#fff");
    g.drawImage(foto, (L - w) / 2, 282, w, h);
  }
  [["Livre", "#e59a22"], ["Reservado", COR.pago]].forEach(([t, cor], i) => {
    const x = 245 + i * 310, y = topo - 115;
    caixa(g, x, y - 34, 280, 68, COR.card, 34);
    g.beginPath(); g.arc(x + 45, y, 18, 0, Math.PI * 2);
    g.fillStyle = cor; g.fill();
    texto(g, t, x + 80, y + 2, 34, COR.txt, "left", 700);
  });
  for (let i = 0; i < 100; i++) {
    const n = String(i).padStart(2, "0"), s = status(n);
    const x = 63 + (i % 10) * 106, y = topo + Math.floor(i / 10) * 106;
    g.beginPath(); g.arc(x, y, 46, 0, Math.PI * 2);
    g.fillStyle = s === "pago" ? COR.pago : s ? COR.res : "#e59a22"; g.fill();
    // brilho da gota
    g.beginPath(); g.ellipse(x - 17, y - 25, 13, 8, -0.6, 0, Math.PI * 2);
    g.fillStyle = "rgba(255,255,255,.55)"; g.fill();
    texto(g, n, x, y + 2, 34, s ? "#fff" : COR.escuro, "center", 700);
  }
  texto(g, "Atualizada em " + agora(), L / 2, topo + 1060, 26, COR.cinza, "center");
  if (link) texto(g, "Escolha o seu: " + link.replace("https://", ""), L / 2, topo + 1120, 34, COR.roxo, "center", 700, 1000);
  return png(c);
}

export function imagemVitoria({ titulo, numero, nome, foto }) {
  const [c, g] = tela(1920);
  const fundo = g.createRadialGradient(L / 2, 650, 50, L / 2, 800, 1300);
  fundo.addColorStop(0, "#5a4326"); fundo.addColorStop(1, "#16110d");
  g.fillStyle = fundo; g.fillRect(0, 0, L, 1920);
  const ouro = g.createLinearGradient(0, 0, L, 1920);
  ouro.addColorStop(0, "#fff0bd"); ouro.addColorStop(0.5, "#e8b24a"); ouro.addColorStop(1, "#b87a1c");
  g.strokeStyle = ouro; g.lineWidth = 6; g.strokeRect(36, 36, L - 72, 1848);
  g.lineWidth = 2; g.strokeRect(56, 56, L - 112, 1808);
  texto(g, titulo.toUpperCase(), L / 2, 140, 44, ouro, "center", 400, 900);
  texto(g, "PARABÉNS!", L / 2, 250, 116, ouro, "center", 800, 960);
  if (foto) {
    const e = Math.min(760 / foto.naturalWidth, 760 / foto.naturalHeight);
    const w = foto.naturalWidth * e, h = foto.naturalHeight * e;
    g.drawImage(foto, (L - w) / 2, 350, w, h);
    g.lineWidth = 4; g.strokeRect((L - w) / 2, 350, w, h);
  }
  g.beginPath(); g.arc(L / 2, 1220, 120, 0, Math.PI * 2); g.fillStyle = ouro; g.fill();
  texto(g, numero, L / 2, 1226, 120, "#2a1704", "center", 800);
  texto(g, "NÚMERO SORTEADO", L / 2, 1390, 32, "#c3b29a", "center");
  texto(g, nome, L / 2, 1500, 78, "#fff3d6", "center", 800, 920);
  texto(g, "Você ganhou o sorteio!", L / 2, 1610, 44, ouro, "center", 400, 920);
  texto(g, "Obrigado a todos por participar ✨", L / 2, 1730, 38, "#f7ead0", "center", 400, 920);
  return png(c);
}
