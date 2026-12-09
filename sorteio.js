// Roleta do sorteio (área do organizador)
const $ = (s) => document.querySelector(s);
const CORES = ["#e8b24a", "#7a4a12", "#f6d27c", "#4a3320"];

// número aleatório sem viés
function aleatorio(max) {
  const a = new Uint32Array(1), limite = Math.floor(2 ** 32 / max) * max;
  do crypto.getRandomValues(a); while (a[0] >= limite);
  return a[0] % max;
}

function desenhar(lista) {
  const c = $("#roleta"), g = c.getContext("2d"), r = c.width / 2, a = (Math.PI * 2) / lista.length;
  g.clearRect(0, 0, c.width, c.height);
  lista.forEach((n, i) => {
    const ini = -Math.PI / 2 + i * a;
    // evita duas fatias vizinhas da mesma cor no fim da volta
    const cor = i === lista.length - 1 && i % CORES.length === 0 ? 1 : i % CORES.length;
    g.beginPath(); g.moveTo(r, r); g.arc(r, r, r - 4, ini, ini + a); g.closePath();
    g.fillStyle = CORES[cor]; g.fill();
    g.save(); g.translate(r, r); g.rotate(ini + a / 2);
    g.fillStyle = cor % 2 ? "#fff3d6" : "#2a1704";
    g.font = `800 ${lista.length > 60 ? 19 : 28}px system-ui, sans-serif`;
    g.textAlign = "right"; g.textBaseline = "middle";
    g.fillText(n, r - 14, 0);
    g.restore();
  });
}

function confetes() {
  const caixa = $("#confetes");
  caixa.replaceChildren(...Array.from({ length: 36 }, (_, i) => {
    const s = document.createElement("i");
    s.style.cssText = `left:${Math.random() * 100}%;background:${["#e8b24a", "#fff3d6", "#2f9467", "#d9673a"][i % 4]};animation-delay:${Math.random()}s`;
    return s;
  }));
}

// numeros(): { pagos: ["00", ...], escolhidos: n }  |  pessoa(n): { nome, telefone }
export function criarSorteio({ numeros, pessoa, compartilhar }) {
  let girando = false, giro = null, vencedor = null;
  const todos = Array.from({ length: 100 }, (_, i) => String(i).padStart(2, "0"));

  function atualizar() {
    if (girando) return;
    const { pagos, escolhidos } = numeros();
    const pronto = escolhidos === 100 && pagos.length === 100;
    $("#sortear").disabled = !pronto;
    $("#situacao").textContent = pronto
      ? "Tudo pronto! Os 100 números estão pagos."
      : `Liberado quando os 100 estiverem pagos: ${escolhidos} escolhidos, ${pagos.length} pagos.`;
    $("#testar").hidden = pronto;
    giro?.cancel();
    desenhar(todos);
  }

  async function girar(teste) {
    if (girando) return;
    if (!teste && vencedor && !confirm(`Já saiu o número ${vencedor}. Sortear de novo?`)) return;
    girando = true;
    $("#sortear").disabled = $("#testar").disabled = true;
    const i = aleatorio(todos.length), n = todos[i];
    const angulo = 360 * 7 - (i + 0.5) * (360 / todos.length);
    giro?.cancel();
    desenhar(todos);
    giro = $("#roleta").animate(
      [{ transform: "rotate(0deg)" }, { transform: `rotate(${angulo}deg)` }],
      { duration: 7000, easing: "cubic-bezier(.12,.7,.1,1)", fill: "forwards" });
    await giro.finished;
    girando = false;
    $("#testar").disabled = false;
    const { pagos, escolhidos } = numeros();
    $("#sortear").disabled = !(escolhidos === 100 && pagos.length === 100);

    const p = pessoa(n);
    if (!teste) vencedor = n;
    $("#ganhoTitulo").textContent = teste ? "TESTE (não vale)" : "🎉 Parabéns! 🎉";
    $("#ganhoNumero").textContent = n;
    $("#ganhoNome").textContent = p?.nome || "Número sem comprador";
    $("#ganhoFone").textContent = p?.telefone || "";
    $("#compartilharVitoria").hidden = teste;
    $("#compartilharVitoria").onclick = () => compartilhar(n, p.nome);
    teste ? $("#confetes").replaceChildren() : confetes();
    $("#ganhador").showModal();
  }

  $("#sortear").onclick = () => girar(false);
  $("#testar").onclick = () => girar(true);
  $("#fecharGanhador").onclick = () => $("#ganhador").close();
  return { atualizar };
}
