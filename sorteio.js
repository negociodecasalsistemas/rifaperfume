// Roleta do sorteio (área do organizador)
const $ = (s) => document.querySelector(s);
const CORES = ["#2b211b", "#ecd193", "#4a3322", "#f7e8bf"];
const BRONZE = "#9a6a26";

// número aleatório sem viés
function aleatorio(max) {
  const a = new Uint32Array(1), limite = Math.floor(2 ** 32 / max) * max;
  do crypto.getRandomValues(a); while (a[0] >= limite);
  return a[0] % max;
}

function desenhar(lista) {
  const c = $("#roleta"), g = c.getContext("2d"), R = c.width / 2, n = lista.length, a = (Math.PI * 2) / n;
  const aro = R * 0.085, rf = R - aro, rc = R * 0.15; // raio das fatias e do miolo
  g.clearRect(0, 0, c.width, c.height);

  // aro dourado com bolinhas de luz
  const ouro = g.createLinearGradient(0, 0, c.width, c.height);
  [[0, "#fff0bd"], [0.35, "#d9a441"], [0.6, "#8f5a14"], [1, "#f4cf7a"]].forEach(([p, v]) => ouro.addColorStop(p, v));
  g.beginPath(); g.arc(R, R, R - 2, 0, Math.PI * 2); g.fillStyle = ouro; g.fill();
  g.beginPath(); g.arc(R, R, rf + 3, 0, Math.PI * 2); g.fillStyle = "#1b1410"; g.fill();
  const luzes = Math.max(24, Math.min(n * 2, 72));
  for (let i = 0; i < luzes; i++) {
    const ang = (i / luzes) * Math.PI * 2, x = R + Math.cos(ang) * (R - aro / 2 - 1), y = R + Math.sin(ang) * (R - aro / 2 - 1);
    g.beginPath(); g.arc(x, y, aro * 0.17, 0, Math.PI * 2); g.fillStyle = "#fff6d6"; g.shadowColor = "#fff0b0"; g.shadowBlur = 8; g.fill();
  }
  g.shadowBlur = 0;

  // fatias
  lista.forEach((num, i) => {
    const ini = -Math.PI / 2 + i * a;
    const cor = n % 2 && i === n - 1 ? BRONZE : CORES[i % CORES.length]; // evita vizinhas iguais no fim da volta
    const claro = cor === CORES[1] || cor === CORES[3];
    g.beginPath(); g.moveTo(R, R); g.arc(R, R, rf, ini, ini + a); g.closePath();
    g.fillStyle = cor; g.fill();
    g.strokeStyle = "rgba(232,178,74,.55)"; g.lineWidth = 1.5; g.stroke();
    g.save(); g.translate(R, R); g.rotate(ini + a / 2);
    g.fillStyle = claro ? "#2a1704" : "#fbeccb";
    g.font = `800 ${n > 70 ? 17 : n > 40 ? 22 : 30}px system-ui, -apple-system, Roboto, sans-serif`;
    g.textAlign = "right"; g.textBaseline = "middle";
    g.fillText(num, rf - 16, 0);
    g.restore();
  });

  // profundidade: escurece de leve para as bordas e clareia perto do miolo
  const sombra = g.createRadialGradient(R, R, rc, R, R, rf);
  sombra.addColorStop(0, "rgba(0,0,0,.35)"); sombra.addColorStop(0.35, "rgba(0,0,0,0)"); sombra.addColorStop(1, "rgba(0,0,0,.22)");
  g.beginPath(); g.arc(R, R, rf, 0, Math.PI * 2); g.fillStyle = sombra; g.fill();

  // miolo dourado
  g.beginPath(); g.arc(R, R, rc + 8, 0, Math.PI * 2); g.fillStyle = "#1b1410"; g.fill();
  const miolo = g.createRadialGradient(R - rc * 0.3, R - rc * 0.35, 2, R, R, rc);
  [[0, "#fff6d2"], [0.55, "#e1ad4a"], [1, "#8f5a14"]].forEach(([p, v]) => miolo.addColorStop(p, v));
  g.beginPath(); g.arc(R, R, rc, 0, Math.PI * 2); g.fillStyle = miolo; g.fill();
  g.beginPath(); g.arc(R, R, rc * 0.32, 0, Math.PI * 2); g.fillStyle = "#2b211b"; g.fill();
}

function confetes() {
  const caixa = $("#confetes");
  caixa.replaceChildren(...Array.from({ length: 36 }, (_, i) => {
    const s = document.createElement("i");
    s.style.cssText = `left:${Math.random() * 100}%;background:${["#e8b24a", "#fff3d6", "#2f9467", "#d9673a"][i % 4]};animation-delay:${Math.random()}s`;
    return s;
  }));
}

// entram na roleta só os números reservados (confirmados)
export function criarSorteio({ reservados, liberado, dia }) {
  let girando = false, giro = null, vencedor = null;
  const todos = Array.from({ length: 100 }, (_, i) => String(i).padStart(2, "0"));

  function atualizar() {
    if (girando) return;
    const lista = reservados(), pronto = liberado(lista.length);
    $("#sortear").disabled = !pronto;
    $("#situacao").textContent = pronto
      ? `Tudo pronto! ${lista.length} números reservados na roleta.`
      : `Sorteio em ${dia}. Reservados até agora: ${lista.length}.`;
    $("#testar").hidden = pronto;
    giro?.cancel();
    desenhar(pronto ? lista : todos);
  }

  async function girar(teste) {
    if (girando) return;
    if (!teste && vencedor && !confirm(`Já saiu o número ${vencedor}. Sortear de novo?`)) return;
    girando = true;
    $("#sortear").disabled = $("#testar").disabled = true;
    const lista = teste ? todos : reservados();
    const i = aleatorio(lista.length), n = lista[i];
    const angulo = 360 * 7 - (i + 0.5) * (360 / lista.length);
    giro?.cancel();
    desenhar(lista);
    giro = $("#roleta").animate(
      [{ transform: "rotate(0deg)" }, { transform: `rotate(${angulo}deg)` }],
      { duration: 7000, easing: "cubic-bezier(.12,.7,.1,1)", fill: "forwards" });
    await giro.finished;
    girando = false;
    $("#testar").disabled = false;
    $("#sortear").disabled = !liberado(reservados().length);

    if (!teste) vencedor = n;
    $("#ganhoTitulo").textContent = teste ? "teste · não vale" : "";
    $("#ganhoTitulo").hidden = !teste;
    $("#ganhoNumero").textContent = n;
    teste ? $("#confetes").replaceChildren() : confetes();
    $("#ganhador").showModal();
  }

  $("#sortear").onclick = () => girar(false);
  $("#testar").onclick = () => girar(true);
  $("#fecharGanhador").onclick = () => $("#ganhador").close();
  return { atualizar };
}
