import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import { getDatabase, ref, onValue, update, get } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-database.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import { RIFA, firebaseConfig } from "./config.js";
import { imagemRelatorio, imagemRifa, imagemVitoria } from "./relatorio.js";
import { criarSorteio } from "./sorteio.js";
import { FOTO } from "./foto.js";

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const auth = getAuth(app);
const $ = (s) => document.querySelector(s);
const pad = (n) => String(n).padStart(2, "0");

const selecionados = new Set(), manuais = new Set();
let mini = null, sorteio = null, numeros = {}, pedidos = {}, escolhidos = [], admin = false, pararPedidos = null;

const params = new URLSearchParams(location.search);
// área do organizador só existe no endereço /organizador
const rotaAdmin = location.pathname.replace(/\/$/, "") === "/organizador";
// a tela inicial sempre abre escura; o botão troca para o tema claro
document.querySelector("#tema").onclick = () => {
  const claro = document.body.classList.toggle("claro");
  document.querySelector('meta[name="theme-color"]').content = claro ? "#f3ede2" : "#2b2522";
  const botao = document.querySelector("#tema");
  botao.textContent = claro ? "🌙" : "☀️";
  botao.title = claro ? "Usar tema escuro" : "Usar tema claro";
  botao.setAttribute("aria-label", botao.title);
};
if (!rotaAdmin && params.has("confirmar")) location.replace("/organizador" + location.search); // links antigos
let confirmar = rotaAdmin && params.get("c")
  ? { n: params.get("confirmar"), token: params.get("c") } : null;

document.title = RIFA.titulo;
$("#titulo").textContent = RIFA.titulo;
$("#descricao").textContent = RIFA.descricao;
if (RIFA.preco) {
  $("#preco").textContent = RIFA.preco;
  $("#preco").hidden = false;
}
$("#data").textContent = RIFA.sorteio;
$("#chave").textContent = RIFA.pix;
// só aparece se a imagem carregar
$("#foto").onload = () => ($("#foto").hidden = false);
$("#foto").src = $("#capa").src = FOTO;

const aviso = (t) => { $("#aviso").textContent = t; $("#aviso").hidden = !t; };

const plural = (q) => `${q} ${q === 1 ? "número" : "números"}`;
const preco = Number(String(RIFA.preco).replace(/[^\d,]/g, "").replace(",", ".")) || 0;
const reais = (q) => preco ? (q * preco).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "—";
const fone = (t) => t.replace(/^(\d{2})(\d{4,5})(\d{4})$/, "($1) $2-$3");

// só fica marcado depois que o organizador confirma
const reservado = (n) => numeros["n" + n]?.status === "pago";

// ---------- Grade ----------
const bolas = Array.from({ length: 100 }, (_, i) => {
  const b = document.createElement("button");
  b.className = "bola";
  b.textContent = pad(i);
  b.disabled = true;
  b.onclick = () => alternar(selecionados, pad(i), atualizarSelecao);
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
    if (r) selecionados.delete(pad(i));
  });
  atualizarSelecao();
  if (!carregou && !rotaAdmin) aviso("");
  carregou = true;
  desenharPainel();
}, (e) => { console.error(e); aviso(""); });

// ---------- Reserva ----------
const novoToken = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, "0")).join("");

function alternar(conjunto, n, depois) {
  conjunto.has(n) ? conjunto.delete(n) : conjunto.add(n);
  depois();
}

function atualizarSelecao() {
  bolas.forEach((b, i) => b.classList.toggle("marcado", selecionados.has(pad(i))));
  const q = selecionados.size;
  $("#continuar").hidden = !q || rotaAdmin;
  $("#divulgar").style.visibility = q ? "hidden" : ""; // o botão flutuante ocupa esse lugar
  $("#continuar").textContent = `Continuar · ${plural(q)} · ${reais(q)} →`;
}

// depois do pedido, a janela só fecha quando a pessoa tocar em "Enviar no WhatsApp"
let faltaEnviar = false;
$("#zap").addEventListener("click", () => { faltaEnviar = false; $("#concluir").hidden = false; });
$("#modal").addEventListener("cancel", (e) => faltaEnviar && e.preventDefault()); // tecla Esc / voltar
$("#modal").addEventListener("close", () => faltaEnviar && $("#modal").showModal());

function abrir() {
  escolhidos = [...selecionados].sort();
  document.querySelectorAll(".num").forEach((e) => (e.textContent = escolhidos.join(", ")));
  const total = `Total: ${reais(escolhidos.length)}`;
  document.querySelector(".valor-destaque").textContent = total;
  $("#valor").textContent = ` (${reais(escolhidos.length)})`;
  $("#form").hidden = false;
  $("#sucesso").hidden = true;
  $("#erro").textContent = "";
  $("#copiar").textContent = "Copiar chave Pix";
  $("#modal").showModal();
}
$("#continuar").onclick = abrir;
document.querySelectorAll(".fechar").forEach((b) => (b.onclick = () => $("#modal").close()));

$("#form").onsubmit = async (e) => {
  e.preventDefault();
  const nome = $("#nome").value.trim();
  const telefone = $("#tel").value.replace(/\D/g, "");
  if (nome.length < 2) return ($("#erro").textContent = "Digite seu nome.");
  if (telefone.length < 10 || telefone.length > 11)
    return ($("#erro").textContent = "Digite seu WhatsApp com DDD.");

  const nums = escolhidos, ts = Date.now(), token = novoToken();
  $("#reservar").disabled = true;
  try {
    // um registro por número; o pedido não marca nada até o organizador confirmar
    await update(ref(db), Object.fromEntries(nums.map((n) =>
      [`pedidos/${token}_${n}`, { n, nome, telefone, token, ts }])));
    const link = `${location.origin}/organizador?confirmar=${nums.join("-")}&c=${token}`;
    const linha = "━━━━━━━━━━━━━━";
    const msg = [
      `🎟️ *${RIFA.titulo.toUpperCase()}*`,
      linha,
      `🔢 *Números:* ${nums.join(", ")}`,
      `👤 *Nome:* ${nome}`,
      `📱 *WhatsApp:* ${fone(telefone)}`,
      `💰 *Valor total:* ${reais(nums.length)}`,
      `📅 *Sorteio:* ${RIFA.sorteio}`,
      linha,
      `💳 *Chave Pix:* ${RIFA.pix}`,
      `📎 _Envie o comprovante nesta conversa._`,
      ``,
      `⚠️ Após a confirmação do Pix, mediante o comprovante, seu(s) número(s) será(ão) marcado(s).`,
      linha,
      `🔒 *Confirmação (somente organizador):*`,
      link
    ].join("\n");
    $("#zap").href = `https://wa.me/${RIFA.whatsapp}?text=${encodeURIComponent(msg)}`;
    $("#form").hidden = true;
    $("#sucesso").hidden = false;
    $("#concluir").hidden = true;
    faltaEnviar = true;
    $("#form").reset();
    selecionados.clear();
    atualizarSelecao();
  } catch (err) {
    console.error(err);
    const ocupados = nums.filter(reservado);
    $("#erro").textContent = ocupados.length
      ? `Acabou de ser reservado: ${ocupados.join(", ")}. Feche e escolha outro.`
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

// ---------- Login com e-mail e senha ----------
const ERROS = {
  "auth/invalid-credential": "E-mail ou senha incorretos.",
  "auth/wrong-password": "E-mail ou senha incorretos.",
  "auth/user-not-found": "E-mail ou senha incorretos.",
  "auth/invalid-email": "E-mail inválido.",
  "auth/email-already-in-use": "Esse e-mail já tem conta. Use \"Esqueci minha senha\" para criar uma nova senha.",
  "auth/weak-password": "A senha precisa ter pelo menos 6 caracteres.",
  "auth/too-many-requests": "Muitas tentativas. Aguarde alguns minutos.",
  "auth/operation-not-allowed": "O login por e-mail e senha ainda não foi ativado no Firebase."
};
const falha = (e) => aviso(ERROS[e.code] || "Falha no login: " + e.code);
const emailDigitado = () => $("#email").value.trim().toLowerCase();
const VERIFIQUE = "Enviamos um link de confirmação para o seu e-mail (olhe também o lixo eletrônico). Toque no link e depois entre novamente aqui.";

$("#formLogin").onsubmit = async (e) => {
  e.preventDefault();
  aviso("Entrando…");
  try {
    const { user } = await signInWithEmailAndPassword(auth, emailDigitado(), $("#senha").value);
    if (!user.emailVerified && RIFA.admins.includes(user.email)) {
      await sendEmailVerification(user);
      await signOut(auth);
      aviso(VERIFIQUE);
    }
  } catch (err) { falha(err); }
};

$("#criarSenha").onclick = async () => {
  const email = emailDigitado(), senha = $("#senha").value;
  if (!RIFA.admins.includes(email)) return aviso("Digite o e-mail do organizador.");
  if (senha.length < 6) return aviso("Digite a senha que deseja criar (mínimo 6 caracteres).");
  try {
    const { user } = await createUserWithEmailAndPassword(auth, email, senha);
    await sendEmailVerification(user);
    await signOut(auth);
    aviso(VERIFIQUE);
  } catch (err) { falha(err); }
};

$("#esqueci").onclick = async () => {
  const email = emailDigitado();
  if (!RIFA.admins.includes(email)) return aviso("Digite o e-mail do organizador.");
  try {
    await sendPasswordResetEmail(auth, email);
    aviso("Se essa conta existir, você receberá um e-mail para criar uma nova senha (olhe também o lixo eletrônico).");
  } catch (err) { falha(err); }
};

$("#verSenha").onclick = () => {
  const oculta = $("#senha").type === "password";
  $("#senha").type = oculta ? "text" : "password";
  $("#verSenha").textContent = oculta ? "Ocultar senha" : "Mostrar senha";
};
$("#sair").onclick = () => signOut(auth).then(() => location.reload());

if (rotaAdmin) {
  ["#grade", "header", ".legenda"].forEach((q) => ($(q).hidden = true));
  $("#acoes").hidden = false;
  aviso("Área restrita ao organizador.");

  onAuthStateChanged(auth, async (user) => {
    admin = !!user && user.emailVerified && RIFA.admins.includes(user.email);
    if (admin) $("#formLogin").reset();
    $("#acoes").hidden = admin;
    $("#painel").hidden = !admin;
    $("#login").textContent = user ? "Entrar com outra conta" : "Entrar com Google";
    pararPedidos?.();
    pararPedidos = null;
    pedidos = {};
    if (user && !admin) aviso(RIFA.admins.includes(user.email) ? "Confirme seu e-mail: preencha e-mail e senha e toque em Entrar." : "Essa conta não tem permissão.");
    if (!admin) return;
    aviso("");
    pararPedidos = onValue(ref(db, "pedidos"), (s) => { pedidos = s.val() || {}; desenharPainel(); });
    desenharPainel();
    if (confirmar) await confirmarPeloLink();
  });
}
$("#voltar").onclick = () => location.assign("/");

// marca o número para o dono do pedido
async function marcar(id, p) {
  const atual = (await get(ref(db, "numeros/n" + p.n))).val();
  if (atual?.status === "pago" && atual.pedido !== id) {
    aviso(`O número ${p.n} já está reservado para outra pessoa.`);
    return false;
  }
  await update(ref(db, "numeros/n" + p.n), { status: "pago", ts: Date.now(), pedido: id });
  return true;
}

async function confirmarPeloLink() {
  const { token } = confirmar;
  try {
    if (!/^[0-9a-f]{32}$/.test(token)) return aviso("Link inválido.");
    const todos = (await get(ref(db, "pedidos"))).val() || {};
    const meus = Object.entries(todos).filter(([, p]) => p.token === token && p.n);
    if (!meus.length) return aviso("Esse pedido não existe mais.");
    const ok = [], ocupados = [];
    for (const [id, p] of meus) ((await marcar(id, p)) ? ok : ocupados).push(p.n);
    const nome = meus[0][1].nome;
    aviso([
      ok.length ? `✅ Reservado para ${nome}: ${ok.sort().join(", ")}.` : "",
      ocupados.length ? `⚠️ Já ocupado por outra pessoa: ${ocupados.sort().join(", ")}. Combine outro número ou devolva o Pix.` : ""
    ].join(" ").trim());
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

// logotipo do WhatsApp
const ZAP = '<svg viewBox="0 0 24 24" width="24" height="24" fill="#fff" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>';

// ---------- Edição direta na lista ----------
let editando = false, listaAdiada = false;
$("#editar").onclick = () => {
  editando = !editando;
  $("#editar").textContent = editando ? "Concluir edição" : "Editar";
  desenharPainel();
};
// salva nome e/ou telefone do pedido ali mesmo (o número da rifa não muda)
async function salvarEdicao({ id, nome, telefone }, novoNome, novoTel) {
  novoNome = novoNome.trim();
  const tel = novoTel.replace(/\D/g, "");
  if (novoNome.length < 2 || novoNome.length > 60) return aviso("O nome precisa ter de 2 a 60 letras.");
  if (!/^\d{10,11}$/.test(tel)) return aviso("Telefone com DDD, 10 ou 11 números.");
  const mudou = {};
  if (novoNome !== nome) mudou.nome = novoNome;
  if (tel !== telefone.replace(/\D/g, "")) mudou.telefone = tel;
  if (!Object.keys(mudou).length) return;
  aviso("");
  await update(ref(db, "pedidos/" + id), mudou);
}

function desenharPainel() {
  if (!admin) return;
  // não apaga o que está sendo digitado: redesenha a lista quando o campo perder o foco
  if (editando && $("#lista").contains(document.activeElement) && document.activeElement.tagName === "INPUT") {
    listaAdiada = true;
    return;
  }
  listaAdiada = false;
  sorteio?.atualizar();
  desenharMarcar();
  const { linhas, resumo } = dados();
  $("#resumo").replaceChildren(...resumo.map(([r, v]) => {
    const d = el("div", "cartao");
    d.append(el("small", "", r), el("b", "", v));
    return d;
  }));
  $("#lista").replaceChildren(...linhas.map(({ id, n, nome, telefone, pago }) => {
    const ocupado = !pago && reservado(n);
    const div = el("div", "item"), info = el("div", "info");
    // atalho do WhatsApp na frente de cada participante
    const zap = el("a", "zapLink");
    zap.href = "https://wa.me/55" + telefone.replace(/\D/g, "");
    zap.target = "_blank"; zap.rel = "noopener"; zap.title = "Conversar no WhatsApp";
    zap.setAttribute("aria-label", "Conversar no WhatsApp com " + nome);
    zap.innerHTML = ZAP;
    // mesma linha com ou sem edição: no modo editar, nome e telefone viram campos no próprio lugar
    const linha = el("div", "linha");
    if (editando) {
      const campo = (valor, tipo, rotulo, max) => {
        const c = el("input", "ed");
        c.value = valor; c.type = tipo; c.maxLength = max; c.size = Math.max(valor.length, 2);
        c.setAttribute("aria-label", rotulo);
        c.oninput = () => (c.size = Math.max(c.value.length, 2));
        c.onkeydown = (e) => { if (e.key === "Enter") c.blur(); };
        c.onfocus = () => c.select();
        c.onblur = () => setTimeout(() => listaAdiada && desenharPainel(), 0);
        return c;
      };
      const campoNome = campo(nome, "text", "Nome", 60), campoTel = campo(telefone, "tel", "Telefone", 16);
      const salvar = () => salvarEdicao({ id, nome, telefone }, campoNome.value, campoTel.value)
        .catch(() => aviso("Não foi possível salvar."));
      campoNome.onchange = campoTel.onchange = salvar;
      linha.append(`${n} · `, campoNome, " · ", campoTel);
    } else linha.textContent = `${n} · ${nome} · ${telefone}`;
    info.append(linha,
      el("span", "selo " + (pago ? "pago" : "pendente"), pago ? "Reservado" : ocupado ? "Número já ocupado" : "Aguardando Pix"));
    const botao = (t, fn) => {
      const b = el("button", "", t);
      b.onclick = () => fn().catch(() => aviso("Não foi possível salvar."));
      info.append(b);
    };
    if (!pago && !ocupado) botao("Confirmar pagamento", () => marcar(id, { n, nome }));
    botao(pago ? "Liberar número" : "Excluir pedido", async () => {
      if (confirm(pago ? `Liberar o número ${n}?` : `Excluir o pedido de ${nome}?`))
        await update(ref(db), { [`pedidos/${id}`]: null, ...(pago && { [`numeros/n${n}`]: null }) });
    });
    div.append(zap, info);
    return div;
  }));
}

// ---------- Imagens ----------
// link público do site (sem os dados de confirmação)
const linkRifa = location.origin + "/";
let arquivo = null, legenda = "";
async function mostrarPrevia(gerar, nome, texto = "", ganhador = null) {
  try {
    legenda = texto;
    arquivo = new File([await gerar()], nome, { type: "image/png" });
    URL.revokeObjectURL($("#previaImg").src);
    $("#previaImg").src = URL.createObjectURL(arquivo);
    // botão do WhatsApp só aparece na imagem do vencedor
    $("#zapGanhador").hidden = $("#dicaGanhador").hidden = !ganhador;
    if (ganhador) {
      const numero = "55" + ganhador.replace(/\D/g, "");
      $("#zapGanhador").href = `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
    }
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
$("#divulgar").hidden = rotaAdmin;
$("#compartilharRifa2").onclick = rifaAtual;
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
// o WhatsApp não aceita anexo por link: salva a imagem e abre a conversa do ganhador
$("#zapGanhador").onclick = baixar;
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
});
function trocarAba(aba) {
  for (const [nome, id] of [["Lista", "#telaLista"], ["Marcar", "#telaMarcar"], ["Sorteio", "#telaSorteio"]]) {
    $(id).hidden = nome !== aba;
    $("#aba" + nome).classList.toggle("ativa", nome === aba);
  }
  if (aba === "Sorteio") sorteio.atualizar();
}
for (const nome of ["Lista", "Marcar", "Sorteio"]) $("#aba" + nome).onclick = () => trocarAba(nome);

// ---------- Marcação manual ----------
mini = Array.from({ length: 100 }, (_, i) => {
  const b = el("button", "", pad(i));
  b.type = "button";
  b.onclick = () => alternar(manuais, pad(i), desenharMarcar);
  $("#mGrade").append(b);
  return b;
});
function desenharMarcar() {
  if (!mini) return;
  mini.forEach((b, i) => {
    const n = pad(i);
    if (reservado(n)) manuais.delete(n);
    b.disabled = reservado(n);
    b.className = manuais.has(n) ? "marcado" : "";
  });
  const q = manuais.size;
  $("#mSalvar").disabled = !q;
  $("#mSalvar").textContent = q ? `Reservar ${plural(q)} · ${reais(q)}` : "Escolha os números";
}
$("#telaMarcar").onsubmit = async (e) => {
  e.preventDefault();
  const nome = $("#mNome").value.trim(), telefone = $("#mTel").value.replace(/\D/g, "");
  if (nome.length < 2 || telefone.length < 10 || telefone.length > 11)
    return ($("#mErro").textContent = "Preencha o nome e o WhatsApp com DDD.");
  const nums = [...manuais].sort(), ts = Date.now(), token = novoToken(), dadosNovos = {};
  for (const n of nums) {
    dadosNovos[`pedidos/${token}_${n}`] = { n, nome, telefone, token, ts };
    dadosNovos[`numeros/n${n}`] = { status: "pago", ts, pedido: `${token}_${n}` };
  }
  $("#mErro").textContent = "";
  try {
    await update(ref(db), dadosNovos);
    manuais.clear();
    $("#telaMarcar").reset();
    desenharMarcar();
    alert(`Reservado para ${nome}: ${nums.join(", ")}`);
  } catch (err) {
    console.error(err);
    $("#mErro").textContent = "Não foi possível salvar.";
  }
};
desenharMarcar();
if (admin) sorteio.atualizar();
