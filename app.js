import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import { getDatabase, ref, onValue, update, get } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-database.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import { RIFA, firebaseConfig } from "./config.js";

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const auth = getAuth(app);
const $ = (s) => document.querySelector(s);
const pad = (n) => String(n).padStart(2, "0");

let numeros = {}, pedidos = {}, escolhido = null, admin = false, pararPedidos = null;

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
}
$("#chave").textContent = RIFA.pix;
// só aparece se a imagem carregar
$("#foto").onload = () => ($("#foto").hidden = false);
if (RIFA.imagem) $("#foto").src = RIFA.imagem;

const aviso = (t) => { $("#aviso").textContent = t; $("#aviso").hidden = !t; };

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
    const s = numeros["n" + pad(i)]?.status;
    b.className = "bola " + (s || "");
    b.disabled = !!s;
    b.title = s || "livre";
  });
  if (!carregou && !confirmar) aviso("");
  carregou = true;
  desenharPainel();
}, () => aviso("Não foi possível carregar. Verifique as regras do banco de dados."));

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

  const n = escolhido, k = "n" + n, ts = Date.now();
  const token = Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, "0")).join("");
  $("#reservar").disabled = true;
  try {
    // grava os dois juntos; as regras recusam se alguém pegou o número antes
    await update(ref(db), {
      [`numeros/${k}`]: { status: "reservado", ts },
      [`pedidos/${k}`]: { nome, telefone, token, ts }
    });
    const link = `${location.origin}${location.pathname}?confirmar=${n}&c=${token}`;
    const msg = [
      `*COMANDA - ${RIFA.titulo}*`,
      `Número: *${n}*`,
      `Nome: ${nome}`,
      `Telefone: ${telefone}`,
      RIFA.preco ? `Valor: ${RIFA.preco}` : null,
      `Pix: ${RIFA.pix}`,
      ``,
      `⚠️ Após a confirmação do Pix, mediante o comprovante, seu número será marcado.`,
      ``,
      `Confirmar (somente organizador):`,
      link
    ].filter((l) => l !== null).join("\n");
    $("#zap").href = `https://wa.me/${RIFA.whatsapp}?text=${encodeURIComponent(msg)}`;
    $("#form").hidden = true;
    $("#sucesso").hidden = false;
    $("#form").reset();
  } catch (err) {
    console.error(err);
    $("#erro").textContent = numeros[k]
      ? "Esse número acabou de ser reservado. Escolha outro."
      : "Não foi possível reservar. Tente novamente.";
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

// ---------- Organizador ----------
const entrar = () => signInWithPopup(auth, new GoogleAuthProvider())
  .catch((e) => aviso("Falha no login: " + e.code + ". Abra o link no Chrome ou Safari."));
$("#login").onclick = () => (auth.currentUser ? signOut(auth) : entrar());

if (confirmar) {
  aviso("Para confirmar o número, entre com a conta do organizador.");
  $("#login").className = "btn";
  $("#aviso").after($("#login"));
}

onAuthStateChanged(auth, async (user) => {
  admin = !!user && user.email === RIFA.adminEmail;
  $("#login").textContent = user ? "Sair" : confirmar ? "Entrar com Google" : "Área do organizador";
  $("#painel").hidden = !admin;
  pararPedidos?.();
  pararPedidos = null;
  pedidos = {};
  if (user && !admin) aviso("Essa conta não tem permissão.");
  if (!admin) return;
  pararPedidos = onValue(ref(db, "pedidos"), (s) => { pedidos = s.val() || {}; desenharPainel(); });
  if (confirmar) await confirmarPeloLink();
});

async function confirmarPeloLink() {
  const { n, token } = confirmar;
  try {
    if (!/^\d{2}$/.test(n)) return aviso("Link inválido.");
    const p = (await get(ref(db, "pedidos/n" + n))).val();
    if (!p || p.token !== token) {
      aviso(`Link do número ${n} não vale mais (reserva liberada ou substituída).`);
    } else {
      await update(ref(db, "numeros/n" + n), { status: "pago" });
      aviso(`✅ Número ${n} confirmado para ${p.nome}!`);
    }
    confirmar = null;
    history.replaceState(null, "", location.pathname);
  } catch (e) {
    console.error(e);
    aviso("Erro ao confirmar. Recarregue a página e tente de novo.");
  }
}

function desenharPainel() {
  if (!admin) return;
  const chaves = Object.keys(pedidos).sort();
  const pagos = chaves.filter((k) => numeros[k]?.status === "pago").length;
  $("#resumo").textContent = `${chaves.length} escolhidos · ${pagos} pagos · ${100 - chaves.length} livres`;
  $("#lista").replaceChildren(...chaves.map((k) => {
    const p = pedidos[k], n = k.slice(1), pago = numeros[k]?.status === "pago";
    const div = document.createElement("div");
    div.className = "item";
    const info = document.createElement("div");
    info.textContent = `${n} · ${p.nome} · ${p.telefone} · ${pago ? "PAGO ✅" : "aguardando"}`;
    div.append(info);
    const botao = (texto, fn) => {
      const b = document.createElement("button");
      b.textContent = texto;
      b.onclick = () => fn().catch(() => aviso("Não foi possível salvar."));
      div.append(b);
    };
    if (!pago) botao("Confirmar pagamento", () => update(ref(db, "numeros/" + k), { status: "pago" }));
    botao("Liberar número", async () => {
      if (confirm(`Liberar o número ${n}?`))
        await update(ref(db), { [`numeros/${k}`]: null, [`pedidos/${k}`]: null });
    });
    return div;
  }));
}
