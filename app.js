import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import { getDatabase, ref, onValue, update, get } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-database.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import { RIFA, firebaseConfig } from "./config.js";
import { imagemRelatorio, imagemRifa, imagemVitoria } from "./relatorio.js";
import { criarSorteio } from "./sorteio.js";
import { FOTO } from "./foto.js";

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const auth = getAuth(app);
const $ = (s) => document.querySelector(s);
const pad = (n) => String(n).padStart(2, "0");

let sorteio = null, numeros = {}, pedidos = {}, escolhido = null, admin = false, pararPedidos = null;

const params = new URLSearchParams(location.search);
let confirmar = params.has("confirmar")
  ? { n: params.get("confirmar"), token: params.get("c") } : null;

document.title = RIFA.titulo;
$("#titulo").textContent = RIFA.titulo;
$("#descricao").textContent = RIFA.descricao;
if (RIFA.preco) {
  $("#preco").textContent = RIFA.preco + " por número";
  $("#preco").hidden = false;
  $("#valor").textContent = ` (${RIFA.preco})`;
  document.querySelector(".valor-destaque").textContent = "Valor: " + RIFA.preco;
}
$("#data").textContent = RIFA.sorteio;
$("#chave").textContent = RIFA.pix;
// só aparece se a imagem carregar
$("#foto").onload = () => ($("#foto").hidden = false);
$("#foto").src = $("#capa").src = FOTO;

const aviso = (t) => { $("#aviso").textContent = t; $("#aviso").hidden = !t; };

// só fica marcado depois que o organizador confirma
const reservado = (n) => numeros["n" + n]?.status === "pago";

// ---------- Grade ----------
const bolas = Array.from({ length: 100 }, (_, i) => {
  const b = document.createElement("button");
  b.className = "bola";
  b.textContent = pad(i);
  b.disabled = true;
  b.onclick = () => abrir(pad(i));
  $("#grade").append(b);
  return b;
});

let carregou = false;
onValue(ref(db, "numeros"), (snap) => {
  numeros = snap.val() || {};
  bolas.forEach((b, i) => {
    const r = reservado(pad(i));
    b.className = "bola " + (r ? "reservado" : "");
    b.disabled = r;
    b.title = r ? "reservado" : "livre";
  });
  if (!carregou && !confirmar) aviso("");
  carregou = true;
  desenharPainel();
}, (e) => { console.error(e); aviso(""); });

// ---------- Reserva ----------
function abrir(n) {
  escolhido = n;
  document.querySelectorAll(".num").forEach((e) => (e.textContent = n));
  $("#form").hidden = false;
  $("#sucesso").hidden = true;
  $("#erro").textContent = "";
  $("#copiar").textContent = "Copiar chave Pix";
  $("#modal").showModal();
}
document.querySelectorAll(".fechar").forEach((b) => (b.onclick = () => $("#modal").close()));

$("#form").onsubmit = async (e) => {
  e.preventDefault();
  const nome = $("#nome").value.trim();
  const telefone = $("#tel").value.replace(/\D/g, "");
  if (nome.length < 2) return ($("#erro").textContent = "Digite seu nome.");
  if (telefone.length < 10 || telefone.length > 11)
    return ($("#erro").textContent = "Digite o telefone com DDD.");

  const n = escolhido, ts = Date.now();
  const token = Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, "0")).join("");
  $("#reservar").disabled = true;
  try {
    // o pedido não marca o número; quem marca é o organizador
    await update(ref(db), { [`pedidos/${token}`]: { n, nome, telefone, token, ts } });
    const link = `${location.origin}${location.pathname}?confirmar=${n}&c=${token}`;
    const linha = "━━━━━━━━━━━━━━";
    const msg = [
      `🎟️ *${RIFA.titulo.toUpperCase()}*`,
      linha,
      `🔢 *Número:* ${n}`,
      `👤 *Nome:* ${nome}`,
      `📱 *Telefone:* ${fone(telefone)}`,
      `💰 *Valor:* ${RIFA.preco}`,
      `📅 *Sorteio:* ${RIFA.sorteio}`,
      linha,
      `💳 *Chave Pix:* ${RIFA.pix}`,
      `📎 _Envie o comprovante nesta conversa._`,
      ``,
      `⚠️ Após a confirmação do Pix, mediante o comprovante, seu número será marcado.`,
      linha,
      `🔒 *Confirmação (somente organizador):*`,
      link
    ].join("\n");
    $("#zap").href = `https://wa.me/${RIFA.whatsapp}?text=${encodeURIComponent(msg)}`;
    $("#form").hidden = true;
    $("#sucesso").hidden = false;
    $("#form").reset();
  } catch (err) {
    console.error(err);
    $("#erro").textContent = reservado(n)
      ? "Esse número acabou de ser reservado. Escolha outro."
      : "Não foi possível enviar. Tente novamente.";
  } finally {
    $("#reservar").disabled = false;
  }
};

$("#copiar").onclick = async () => {
  try {
    await navigator.clipboard.writeText(RIFA.pix);
    $("#copiar").textContent = "Chave copiada ✓";
  } catch {
    $("#copiar").textContent = "Segure sobre a chave para copiar";
  }
};

// ---------- Painel ----------
const preco = Number(String(RIFA.preco).replace(/[^\d,]/g, "").replace(",", ".")) || 0;
const reais = (q) => preco ? (q * preco).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "—";
const fone = (t) => t.replace(/^(\d{2})(\d{4,5})(\d{4})$/, "($1) $2-$3");

const el = (tag, classe, t) => {
  const e = document.createElement(tag);
  e.className = classe;
  if (t !== undefined) e.textContent = t;
  return e;
};

// ---------- Organizador (só pelo link da comanda) ----------
const entrar = () => signInWithPopup(auth, new GoogleAuthProvider())
  .catch((e) => aviso("Falha no login: " + e.code + ". Abra o link no Chrome ou Safari."));
$("#login").onclick = entrar;
$("#sair").onclick = () => signOut(auth).then(() => location.reload());

function verPainel(abrir) {
  $("#painel").hidden = !abrir;
  ["#grade", "header", ".legenda", "#acoes"].forEach((s) => ($(s).hidden = abrir));
  if (abrir) { aviso(""); desenharPainel(); }
}
$("#abrirPainel").onclick = () => verPainel(true);
$("#voltar").onclick = () => verPainel(false);

if (confirmar) {
  $("#acoes").hidden = false;
  aviso("Para confirmar o número, entre com a conta do organizador.");

  onAuthStateChanged(auth, async (user) => {
    admin = !!user && RIFA.admins.includes(user.email);
    $("#login").hidden = admin;
    $("#login").textContent = user ? "Entrar com outra conta" : "Entrar com Google";
    $("#abrirPainel").hidden = $("#compartilharRifa").hidden = !admin;
    pararPedidos?.();
    pararPedidos = null;
    pedidos = {};
    if (user && !admin) aviso("Essa conta não tem permissão.");
    if (!admin) return;
    pararPedidos = onValue(ref(db, "pedidos"), (s) => { pedidos = s.val() || {}; desenharPainel(); });
    await confirmarPeloLink();
  });
}

// marca o número para o dono do pedido
async function marcar(id, p) {
  const atual = (await get(ref(db, "numeros/n" + p.n))).val();
  if (atual?.status === "pago" && atual.pedido !== id) {
    aviso(`O número ${p.n} já está reservado para outra pessoa. Combine outro número ou devolva o Pix de ${p.nome}.`);
    return false;
  }
  await update(ref(db, "numeros/n" + p.n), { status: "pago", ts: Date.now(), pedido: id });
  return true;
}

async function confirmarPeloLink() {
  const { n, token } = confirmar;
  try {
    if (!/^\d{2}$/.test(n) || !/^[0-9a-f]{32}$/.test(token)) return aviso("Link inválido.");
    const p = (await get(ref(db, "pedidos/" + token))).val();
    if (!p || p.n !== n) return aviso(`Esse pedido do número ${n} não existe mais.`);
    if (await marcar(token, p)) aviso(`✅ Número ${n} reservado para ${p.nome}!`);
  } catch (e) {
    console.error(e);
    aviso("Erro ao confirmar. Recarregue a página e tente de novo.");
  }
}

function dados() {
  const linhas = Object.entries(pedidos).filter(([, p]) => p.n).map(([id, p]) => ({
    id, n: p.n, nome: p.nome, telefone: fone(p.telefone),
    pago: reservado(p.n) && numeros["n" + p.n].pedido === id
  })).sort((a, b) => a.n.localeCompare(b.n) || b.pago - a.pago);
  const marcados = linhas.filter((l) => l.pago).length;
  const aguardando = linhas.filter((l) => !reservado(l.n)).length;
  const resumo = [
    ["Reservados", marcados], ["Aguardando", aguardando], ["Livres", 100 - marcados],
    ["Recebido", reais(marcados)], ["A confirmar", reais(aguardando)], ["Meta total", reais(100)]
  ];
  return { linhas, resumo };
}

function desenharPainel() {
  if (!admin) return;
  sorteio?.atualizar();
  const { linhas, resumo } = dados();
  $("#resumo").replaceChildren(...resumo.map(([r, v]) => {
    const d = el("div", "cartao");
    d.append(el("small", "", r), el("b", "", v));
    return d;
  }));
  $("#lista").replaceChildren(...linhas.map(({ id, n, nome, telefone, pago }) => {
    const ocupado = !pago && reservado(n);
    const div = el("div", "item");
    div.append(el("div", "", `${n} · ${nome} · ${telefone}`),
      el("span", "selo " + (pago ? "pago" : "pendente"), pago ? "Reservado" : ocupado ? "Número já ocupado" : "Aguardando Pix"));
    const botao = (t, fn) => {
      const b = el("button", "", t);
      b.onclick = () => fn().catch(() => aviso("Não foi possível salvar."));
      div.append(b);
    };
    if (!pago && !ocupado) botao("Confirmar pagamento", () => marcar(id, { n, nome }));
    botao(pago ? "Liberar número" : "Excluir pedido", async () => {
      if (confirm(pago ? `Liberar o número ${n}?` : `Excluir o pedido de ${nome}?`))
        await update(ref(db), { [`pedidos/${id}`]: null, ...(pago && { [`numeros/n${n}`]: null }) });
    });
    return div;
  }));
}

// ---------- Imagens ----------
// link público do site (sem os dados de confirmação)
const linkRifa = location.origin + location.pathname;
let arquivo = null, legenda = "";
async function mostrarPrevia(gerar, nome, texto = "") {
  try {
    legenda = texto;
    arquivo = new File([await gerar()], nome, { type: "image/png" });
    URL.revokeObjectURL($("#previaImg").src);
    $("#previaImg").src = URL.createObjectURL(arquivo);
    $("#previa").showModal();
  } catch (e) {
    console.error(e);
    aviso("Não foi possível gerar a imagem.");
  }
}
const rifaAtual = () => mostrarPrevia(() => imagemRifa({
  titulo: RIFA.titulo, preco: RIFA.preco, sorteio: RIFA.sorteio,
  status: (n) => (reservado(n) ? "pago" : ""),
  foto: $("#foto").naturalWidth ? $("#foto") : null,
  link: linkRifa
}), "rifa.png", `${RIFA.titulo} - escolha o seu número: ${linkRifa}`);
$("#divulgar").onclick = rifaAtual;
$("#divulgar").hidden = !!confirmar;
$("#compartilharRifa").onclick = $("#compartilharRifa2").onclick = rifaAtual;
$("#gerarRelatorio").onclick = () =>
  mostrarPrevia(() => imagemRelatorio({ titulo: RIFA.titulo, ...dados() }), "relatorio.png");
$("#fecharPrevia").onclick = () => $("#previa").close();
function baixar() {
  const a = el("a", "");
  a.href = $("#previaImg").src;
  a.download = arquivo.name;
  document.body.append(a);
  a.click();
  a.remove();
}
$("#baixarImg").onclick = baixar;
$("#enviarImg").onclick = async () => {
  if (navigator.canShare?.({ files: [arquivo] })) {
    try { await navigator.share({ files: [arquivo], ...(legenda && { text: legenda }) }); return; }
    catch (e) { if (e.name === "AbortError") return; }
  }
  baixar(); // sem compartilhamento no navegador
};

// ---------- Sorteio ----------
sorteio = criarSorteio({
  reservados: () => Object.keys(numeros).filter((k) => numeros[k].status === "pago").map((k) => k.slice(1)).sort(),
  liberado: (qtd) => qtd === 100 || (qtd > 0 && new Date().toLocaleDateString("sv") >= RIFA.dataSorteio),
  dia: RIFA.sorteio,
  pessoa: (n) => dados().linhas.find((l) => l.n === n && l.pago),
  compartilhar: (numero, nome) => {
    $("#ganhador").close();
    mostrarPrevia(() => imagemVitoria({
      titulo: RIFA.titulo, numero, nome,
      foto: $("#foto").naturalWidth ? $("#foto") : null
    }), "vencedor.png", `Parabéns, ${nome}! Número ${numero} sorteado. Obrigado por participar!`);
  }
});
function trocarAba(sortear) {
  $("#telaSorteio").hidden = !sortear;
  $("#telaLista").hidden = sortear;
  $("#abaSorteio").classList.toggle("ativa", sortear);
  $("#abaLista").classList.toggle("ativa", !sortear);
  if (sortear) sorteio.atualizar();
}
$("#abaLista").onclick = () => trocarAba(false);
$("#abaSorteio").onclick = () => trocarAba(true);
if (admin) sorteio.atualizar();
