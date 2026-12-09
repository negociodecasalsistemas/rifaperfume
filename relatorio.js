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
    texto(g, l.pago ? "Pago" : "Pendente", 935, y + 34, 25, "#fff", "center", 700);
  });
  return png(c);
}

export function imagemRifa({ titulo, preco, status, foto, link }) {
  const topo = foto ? 520 : 240;
  const [c, g] = tela(topo + 1220);
  texto(g, titulo, L / 2, 75, 62, COR.txt, "center", 800, 1000);
  if (preco) texto(g, preco + " por número", L / 2, 145, 36, COR.roxo, "center", 700);
  if (foto) {
    const e = Math.min(500 / foto.naturalWidth, 310 / foto.naturalHeight);
    const w = foto.naturalWidth * e, h = foto.naturalHeight * e;
    caixa(g, (L - w) / 2 - 12, 180, w + 24, h + 24, "#fff");
    g.drawImage(foto, (L - w) / 2, 192, w, h);
  }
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
  [["Livre", "#e59a22"], ["Reservado", COR.res], ["Pago", COR.pago]].forEach(([t, cor], i) => {
    const x = 250 + i * 240;
    g.beginPath(); g.arc(x, topo + 1040, 15, 0, Math.PI * 2);
    g.fillStyle = cor; g.fill();
    texto(g, t, x + 28, topo + 1042, 30);
  });
  texto(g, "Atualizada em " + agora(), L / 2, topo + 1105, 26, COR.cinza, "center");
  if (link) texto(g, "Escolha o seu: " + link.replace("https://", ""), L / 2, topo + 1165, 34, COR.roxo, "center", 700, 1000);
  return png(c);
}
