/* =====================================================================
   PAINEL DO CREDIARIO - fila de fichas, analise, decisao e avisos
   ===================================================================== */
(function () {
"use strict";
var C = window.CRED, $ = C.$, CFG = C.CFG;
var EQUIPE = window.LOJA.EQUIPE;

/* dados: assets/loja.js */
var L = window.LOJA, Loja = L.Loja, numero = L.numero, normalizar = L.normalizar,
    erroSupabase = L.erroSupabase, LOCAL = L.LOCAL;

var EU = null, FICHAS = [], REGRAS = { teto_pct: 30, juros_mes: 0, loja_whats: CFG.whatsLoja || "", politica: {} };
var AUTO_WA = false, atual = null, conf = {}, ultimo = null;

/* =====================================================================
   2. AVISO DE FICHA NOVA (som + notificacao do navegador)
   ===================================================================== */
function bip() {
  try {
    var A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    var ctx = new A(), o = ctx.createOscillator(), g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination);
    o.type = "sine"; o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
    o.start(); o.frequency.setValueAtTime(1320, ctx.currentTime + 0.18);
    o.stop(ctx.currentTime + 0.52);
    setTimeout(function () { try { ctx.close(); } catch (e) {} }, 900);
  } catch (e) {}
}
function avisar(f) {
  bip();
  C.toast("Ficha nova: " + C.primeiro(f.nome));
  try {
    if (window.Notification && Notification.permission === "granted") {
      var n = new Notification("Nova ficha de crediário", {
        body: f.nome + "\n" + (f.produto || "") + " · " + C.brl(f.valor) + " em " + f.parcelas + "x",
        icon: "assets/icone-192.png", badge: "assets/icone-192.png", tag: f.id, renotify: true
      });
      n.onclick = function () { window.focus(); abrirFicha(f.id); n.close(); };
    }
  } catch (e) {}
}
function pedirNotificacao() {
  if (!window.Notification) { estadoNotif("Este navegador não mostra aviso na tela."); return; }
  Notification.requestPermission().then(function (p) {
    estadoNotif();
    if (p === "granted") { C.toast("Aviso ligado neste aparelho"); bip(); }
  });
}
function estadoNotif(txt) {
  var e = $("notifEstado"); if (!e) return;
  if (txt) { e.textContent = txt; return; }
  var p = window.Notification ? Notification.permission : "indisponivel";
  e.textContent = p === "granted" ? "Ligado: este aparelho avisa quando chega ficha nova."
    : p === "denied" ? "Bloqueado no navegador. Libere as notificações deste site nos ajustes do navegador."
    : "Desligado. Toque no botão abaixo para ligar.";
  $("btnNotif").hidden = p === "granted";
}

/* =====================================================================
   3. LOGIN
   ===================================================================== */
var quemSel = EQUIPE[0].usuario;
function montarLogin() {
  var box = $("quem"); box.innerHTML = "";
  EQUIPE.forEach(function (p) {
    var b = document.createElement("button");
    b.type = "button"; b.textContent = p.nome;
    b.setAttribute("aria-pressed", p.usuario === quemSel ? "true" : "false");
    b.addEventListener("click", function () {
      quemSel = p.usuario;
      Array.prototype.forEach.call(box.children, function (c) {
        c.setAttribute("aria-pressed", c === b ? "true" : "false");
      });
      $("senha").focus();
    });
    box.appendChild(b);
  });
  if (Loja.tipo === "local") {
    $("senha").parentElement.hidden = true;
    $("loginNota").textContent = "Modo local: o sistema ainda não está ligado na nuvem, " +
      "então as fichas ficam guardadas só neste aparelho. Serve para testar.";
  } else {
    $("loginNota").textContent = "A senha é a que você cadastrou no Supabase.";
  }
}
function entrar() {
  var err = $("loginErr"); err.hidden = true;
  var senha = $("senha").value;
  if (Loja.tipo === "nuvem" && !senha) { err.textContent = "Digite sua senha."; err.hidden = false; return; }
  $("btnEntrar").disabled = true; $("btnEntrar").textContent = "Entrando...";
  Loja.entrar(quemSel, senha).then(function (perfil) {
    EU = perfil; iniciarApp();
  }).catch(function (e) {
    err.textContent = erroSupabase(e); err.hidden = false;
  }).then(function () {
    $("btnEntrar").disabled = false; $("btnEntrar").textContent = "Entrar";
  });
}

/* =====================================================================
   4. TELAS
   ===================================================================== */
function ver(v) {
  ["novas", "ficha", "hist", "cfg"].forEach(function (x) { $("v" + x).hidden = x !== v; });
  Array.prototype.forEach.call($("tabs").children, function (b) {
    b.setAttribute("aria-pressed", b.dataset.v === v ? "true" : "false");
  });
  window.scrollTo(0, 0);
}

function linkPublico() {
  return location.href.replace(/painel\.html.*$/, "index.html").replace(/\/$/, "/index.html");
}

function iniciarApp() {
  $("telaLogin").hidden = true; $("telaApp").hidden = false;
  $("quemSou").textContent = (EU.papel === "admin" ? "Administrador · " : "Vendedora · ") + EU.nome;
  $("cfgQuem").textContent = EU.nome + " · " + (EU.papel === "admin" ? "administrador" : "vendedora");
  $("cardIntegra").hidden = EU.papel !== "admin";
  $("cardRegras").querySelectorAll("input").forEach(function (i) { i.disabled = EU.papel !== "admin"; });
  $("btnRegras").hidden = EU.papel !== "admin";
  $("linkPublico").textContent = linkPublico();
  $("btnExemplo").hidden = Loja.tipo !== "local";
  if (Loja.tipo === "local") {
    $("avisoModo").hidden = false;
    $("avisoModo").innerHTML = "<b>Modo local.</b> As fichas estão guardadas só neste aparelho e o link " +
      "público ainda não entrega nada para a loja. Siga o passo a passo do arquivo " +
      "<b>COMO-LIGAR.md</b> para ligar na nuvem (uns 10 minutos).";
  }
  estadoNotif();
  if (window.Notification && Notification.permission === "default") pedirNotificacao();

  Loja.regras().then(function (r) {
    r = r || {};
    REGRAS = {
      teto_pct: parseInt(r.teto_pct, 10) || 30,
      juros_mes: numero(r.juros_mes),
      loja_whats: r.loja_whats || CFG.whatsLoja || "",
      painel_url: r.painel_url || location.href,
      politica: r.politica || {}
    };
    CFG_POL = L.politicaDe(r || {});
    mostrarRegras();
  }).catch(function () {});

  if (EU.papel === "admin") {
    Loja.integracoes().then(mostrarIntegracoes).catch(function () {});
  }
  Loja.envioAutomatico().then(function (v) { AUTO_WA = v; });

  carregar(true);
  Loja.aoVivo(function (tipo, f) {
    if (tipo === "INSERT") {
      if (!FICHAS.some(function (x) { return x.id === f.id; })) { FICHAS.unshift(f); desenhar(); avisar(f); }
    } else { carregar(false); }
  });
  setInterval(function () { if (!document.hidden) carregar(false); }, 25000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) carregar(false); });
}

function carregar(primeira) {
  return Loja.fichas().then(function (lista) {
    if (!primeira) {
      var antigos = {};
      FICHAS.forEach(function (f) { antigos[f.id] = true; });
      lista.forEach(function (f) { if (!antigos[f.id] && !f.visto) avisar(f); });
    }
    FICHAS = lista; desenhar();
    if (atual) {
      var at = FICHAS.filter(function (f) { return f.id === atual.id; })[0];
      if (at && at.status !== atual.status) { atual = at; abrirFicha(at.id); }
    }
  }).catch(function (e) {
    $("filaVazia").textContent = "Não consegui carregar as fichas: " + erroSupabase(e);
    $("filaVazia").hidden = false;
  });
}

/* =====================================================================
   5. FILA E NUMEROS DO DIA
   ===================================================================== */
function pendentes() {
  return FICHAS.filter(function (f) { return f.status === "novo" || f.status === "analisando"; });
}
function rotulo(s) {
  return { novo: "Nova", analisando: "Analisando", aprovado: "Aprovado",
           contraproposta: "Contraproposta", recusado: "Recusado" }[s] || s;
}
function classe(s) {
  return { novo: "p-novo", analisando: "p-warn", aprovado: "p-ok",
           contraproposta: "p-warn", recusado: "p-bad" }[s] || "p-idle";
}

function desenhar() {
  var fila = $("fila");
  Array.prototype.slice.call(fila.querySelectorAll(".fcard")).forEach(function (n) { n.remove(); });
  var pend = pendentes();
  $("filaVazia").hidden = pend.length > 0;
  pend.forEach(function (f) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "fcard"; b.dataset.novo = f.visto ? "0" : "1";
    b.innerHTML = '<b></b><span class="pill sm"></span><span class="quer"></span>' +
                  '<span class="dono"></span><span class="meta"></span>';
    b.querySelector("b").textContent = f.nome;
    var p = b.querySelector(".pill"); p.className = "pill sm " + classe(f.status); p.textContent = rotulo(f.status);
    b.querySelector(".quer").textContent = (f.produto || "Não informou o aparelho") + " · " +
      C.brl(f.valor) + " em " + f.parcelas + "x" + (f.entrada > 0 ? " · entrada " + C.brl(f.entrada) : "");
    var dono = b.querySelector(".dono");
    dono.textContent = f.atendente ? "Com " + f.atendente : "";
    dono.hidden = !f.atendente;
    b.querySelector(".meta").textContent = f.protocolo + " · " + C.quando(f.criado_em) +
      " · renda " + C.brl(f.renda);
    b.addEventListener("click", function () { abrirFicha(f.id); });
    fila.appendChild(b);
  });

  var naoVistas = FICHAS.filter(function (f) { return !f.visto && f.status === "novo"; }).length;
  $("cntNovas").textContent = naoVistas; $("cntNovas").hidden = naoVistas === 0;
  document.title = (naoVistas ? "(" + naoVistas + ") " : "") + "Painel · Crediário Tecno Cell";

  var hoje = C.diaSP(), mes = hoje.slice(0, 7);
  var doDia = FICHAS.filter(function (f) { return C.diaSP(f.criado_em) === hoje; });
  var doMes = FICHAS.filter(function (f) { return C.diaSP(f.criado_em).slice(0, 7) === mes; });
  var ap = function (a) { return a.filter(function (f) { return f.status === "aprovado"; }).length; };
  var decididas = function (a) { return a.filter(function (f) { return ["aprovado", "recusado", "contraproposta"].indexOf(f.status) > -1; }).length; };
  $("kEsp").textContent = pend.length;
  $("kEspSub").textContent = pend.length === 1 ? "ficha esperando" : "fichas esperando";
  $("kAprov").textContent = ap(doDia);
  $("kAprovSub").textContent = doDia.length ? doDia.length + " chegaram hoje" : "nenhuma hoje";
  $("kTaxa").textContent = decididas(doMes) ? Math.round(ap(doMes) / decididas(doMes) * 100) + "%" : "—";
  $("kMesSub").textContent = doMes.length + (doMes.length === 1 ? " ficha no mês" : " fichas no mês");

  desenharHistorico();
}

function desenharHistorico() {
  var box = $("hist");
  Array.prototype.slice.call(box.querySelectorAll(".hrow")).forEach(function (n) { n.remove(); });
  var decididas = FICHAS.filter(function (f) {
    return ["aprovado", "recusado", "contraproposta"].indexOf(f.status) > -1;
  });
  $("histVazio").hidden = decididas.length > 0;
  decididas.slice(0, 80).forEach(function (f) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "hrow";
    b.innerHTML = '<span class="s"></span><span class="n"><b></b><small></small></span><span class="pill sm"></span>';
    b.querySelector(".s").textContent = f.score == null ? "—" : f.score;
    b.querySelector("b").textContent = f.nome + (f.produto ? " · " + f.produto : "");
    b.querySelector("small").textContent = C.dataHora(f.decidido_em || f.criado_em) + " · " +
      C.brl(f.valor) + (f.comprometimento ? " · " + f.comprometimento + "%" : "") +
      (f.decidido_por ? " · " + f.decidido_por : "");
    var p = b.querySelector(".pill"); p.className = "pill sm " + classe(f.status); p.textContent = rotulo(f.status);
    b.addEventListener("click", function () { abrirFicha(f.id); });
    box.appendChild(b);
  });
}

/* =====================================================================
   6. A POLITICA ANALISA A FICHA
   ===================================================================== */
var P = window.POLITICA, CFG_POL = P.PADRAO, conf = null, ultimo = null;

function dadosDoMotor() {
  if (!atual) return {};
  var c = conf ? conf.ler() : (atual.conferencia || {});
  if (atual.aparelho_entrada) c.aparelho_entrada_valor = C.valorDe("a_troca");
  return Object.assign({
    renda: atual.renda, outras_parcelas: atual.outras_parcelas,
    valor: atual.valor, entrada: atual.entrada, parcelas: atual.parcelas,
    tipo_renda: atual.vinculo, tempo_emprego: atual.tempo_emprego,
    moradia: atual.moradia, aparelho_entrada: atual.aparelho_entrada,
    parcela_desejada: atual.parcela_desejada,
    historico_loja: (c.historico_loja || atual.historico_loja || "novo")
  }, c);
}
function analisar(salvar) {
  if (!atual) return null;
  ultimo = P.avaliar(dadosDoMotor(), CFG_POL);
  desenharVeredito(ultimo);
  if (salvar !== false) salvarConferencia();
  return ultimo;
}

function listar(cardId, listaId, itens) {
  $(cardId).hidden = !itens.length;
  var ul = $(listaId); ul.innerHTML = "";
  itens.forEach(function (t) { var li = document.createElement("li"); li.textContent = t; ul.appendChild(li); });
}
function resumoEm(dl, linhas) {
  dl.innerHTML = "";
  linhas.forEach(function (x) {
    if (!x[1]) return;
    var d = document.createElement("div"), dt = document.createElement("dt"), dd = document.createElement("dd");
    dt.textContent = x[0];
    if (x[2]) { var a = document.createElement("a"); a.href = x[2]; a.target = "_blank"; a.rel = "noopener";
                a.textContent = x[1]; dd.appendChild(a); } else dd.textContent = x[1];
    d.appendChild(dt); d.appendChild(dd); dl.appendChild(d);
  });
}

function desenharVeredito(r) {
  $("aScore").innerHTML = r.score + "<small>/1000</small>";
  $("aPill").className = "pill p-" + r.cor;
  $("aPill").textContent = r.rotulo;
  $("aFaixa").textContent = "Faixa " + r.faixa + " · " + r.faixa_rotulo +
    (r.cliente_novo ? " · primeira compra" : "");

  resumoEm($("aNumeros"), [
    ["Quer levar", atual.valor > 0
      ? (atual.produto || "não informado") + " · " + C.brl(atual.valor)
      : "ainda não escolheu o aparelho"],
    ["Entrada", r.entrada_total > 0
      ? C.brl(r.entrada_total) + (r.entrada_aparelho > 0
          ? " (" + C.brl(r.entrada_dinheiro) + " em dinheiro + aparelho " + C.brl(r.entrada_aparelho) + ")"
          : " em dinheiro")
      : "sem entrada"],
    ["Fica em", atual.valor > 0 ? atual.parcelas + "x de " + C.brl(r.parcela) : ""],
    ["Crediário liberado", C.brl(r.limite) + " — mandou " + r.limite_motivo],
    ["Entrada mínima", r.entrada_minima > 0 ? C.brl(r.entrada_minima) : "não precisa"],
    ["Prazo máximo", r.prazo_max + "x"],
    ["Disse que cabe", r.poder_compra
      ? C.brl(r.poder_compra.quer) + " por mês — com isso leva até " +
        C.brl(r.poder_compra.leva_ate) + " em " + r.poder_compra.prazo + "x"
      : ""]
  ]);

  var pct = r.comprometimento;
  var cor = pct == null ? "var(--rule)" : pct <= CFG_POL.teto_renda_conforto_pct ? "var(--ok)"
          : pct <= CFG_POL.teto_renda_pct ? "var(--warn)" : "var(--bad)";
  $("aPct").textContent = pct == null ? "—" : C.pctTxt(pct);
  $("aPct").style.color = cor;
  $("aFill").style.width = (pct == null ? 0 : Math.min(100, pct / 50 * 100)) + "%";
  $("aFill").style.background = cor;
  $("aPctNote").textContent = pct == null ? "" :
    "Parcela máxima dentro do teto de " + CFG_POL.teto_renda_pct + "%: " + C.brl(r.parcela_max) +
    (atual.outras_parcelas ? " (já descontando as outras parcelas dele)." : ".");

  var cp = r.contraproposta, pc = r.poder_compra;
  $("aProposta").hidden = !(cp || pc);
  if (!cp && pc) {
    $("aPropostaTxt").innerHTML = "Pagando <b>" + C.brl(pc.quer) + " por mês</b> em " + pc.prazo +
      "x, ele leva até <b>" + C.brl(pc.leva_ate) + "</b>.";
    $("aPropostaOu").textContent = "A vendedora fecha o aparelho e as condições com ele na loja.";
  }
  if (cp) {
    $("aPropostaTxt").innerHTML = "Entrada de <b>" + C.brl(cp.entrada) + "</b> e o resto em <b>" +
      cp.prazo + "x de " + C.brl(cp.parcela) + "</b>.";
    $("aPropostaOu").textContent = "Ou levar um aparelho de até " + C.brl(cp.alternativa_valor) +
      " sem entrada, em " + cp.prazo + "x de " + C.brl(cp.alternativa_parcela) + ".";
  }

  listar("cBloqueios", "aBloqueios", r.bloqueios);
  listar("cAlertas", "aAlertas", r.alertas.concat(r.recomendacoes));

  var box = $("aPontos"); box.innerHTML = "";
  r.blocos.forEach(function (b) {
    var d = document.createElement("div"); d.className = "pb";
    d.innerHTML = '<b></b><span></span><div class="tr"><i></i></div><small></small>';
    d.querySelector("b").textContent = b.nome;
    d.querySelector("span").textContent = b.pontos + "/" + b.max;
    var i = d.querySelector("i"), q = b.pontos / b.max;
    i.style.width = Math.round(q * 100) + "%";
    i.style.background = q >= 0.66 ? "var(--ok)" : q >= 0.33 ? "var(--warn)" : "var(--bad)";
    d.querySelector("small").textContent = b.detalhe;
    box.appendChild(d);
  });
}

var tSalvar;
function salvarConferencia() {
  if (!atual || !ultimo) return;
  clearTimeout(tSalvar);
  tSalvar = setTimeout(function () {
    var cfg2 = conf ? conf.ler() : (atual.conferencia || {});
    if (atual.aparelho_entrada) cfg2.aparelho_entrada_valor = C.valorDe("a_troca");
    var patch = {
      conferencia: cfg2,
      score: ultimo.score, faixa: ultimo.faixa, decisao_sugerida: ultimo.decisao,
      limite_sugerido: ultimo.limite, entrada_exigida: ultimo.entrada_minima,
      parcela_calc: Math.round(ultimo.parcela * 100) / 100,
      comprometimento: ultimo.comprometimento, politica_versao: ultimo.versao
    };
    if (atual.status === "novo") patch.status = "analisando";
    Loja.salvar(atual.id, patch).then(function (f) {
      if (f) { atual = f; atualizarNaLista(f); }
    }).catch(function (e) { C.toast("Não salvou a conferência: " + erroSupabase(e)); });
  }, 800);
}
function atualizarNaLista(f) {
  FICHAS = FICHAS.map(function (x) { return x.id === f.id ? f : x; });
  desenhar();
}

/* =====================================================================
   7. ABRIR UMA FICHA
   ===================================================================== */
function abrirFicha(id) {
  var f = FICHAS.filter(function (x) { return x.id === id; })[0];
  if (!f) return;
  atual = f;
  ver("ficha");
  $("aNome").textContent = f.nome;
  $("aProto").textContent = f.protocolo + " · chegou " + C.quando(f.criado_em) +
    (f.origem === "vendedor" && f.vendedor ? " · balcão, com " + f.vendedor : " · pelo link do cliente");
  var st = $("aStatus"); st.className = "pill sm " + classe(f.status); st.textContent = rotulo(f.status);

  resumoEm($("aResumo"), [
    ["CPF", C.mascCpf(f.cpf)], ["Nascimento", f.nascimento],
    ["WhatsApp", C.foneBonito(f.telefone), C.waHref(f.telefone, "Olá, " + C.primeiro(f.nome) + "! Sou da Tecno Cell.")],
    ["Endereço", f.endereco], ["Moradia", P.rotulo("moradia", f.moradia)], ["Mãe", f.mae],
    ["Renda", [P.rotulo("tipo_renda", f.vinculo), f.empresa, f.cargo ? "(" + f.cargo + ")" : ""].filter(Boolean).join(" · ")],
    ["Tempo", P.rotulo("tempo_emprego", f.tempo_emprego)],
    ["Renda mensal", C.brl(f.renda) + (f.outras_parcelas ? " · já paga " + C.brl(f.outras_parcelas) : "")],
    ["Diz que", P.rotulo("historico_loja", f.historico_loja)],
    ["Dá na entrada", f.aparelho_entrada || ""],
    ["Referências", [f.ref1_nome ? f.ref1_nome + " – " + f.ref1_fone : "",
                     f.ref2_nome ? f.ref2_nome + " – " + f.ref2_fone : ""].filter(Boolean).join("\n")],
    ["Recado da vendedora", f.origem === "vendedor" ? f.observacao : ""]
  ]);

  var meu = f.atendente && EU && f.atendente === EU.nome;
  $("atende").dataset.meu = meu ? "1" : "0";
  $("atendeTxt").innerHTML = f.atendente
    ? (meu ? "<b>Este cliente é seu.</b> Você assumiu " + C.quando(f.assumida_em || f.criado_em) + "."
           : "Está com <b>" + f.atendente + "</b> desde " + C.dataHora(f.assumida_em || f.criado_em) + ".")
    : "Ninguém assumiu este cliente ainda.";
  $("btnAssumir").hidden = !!meu;
  $("btnAssumir").textContent = f.atendente ? "Passar para mim" : "Assumir";

  var cf = f.conferencia || {};
  conf = window.CONFERENCIA.montar($("conf"), cf, function () { analisar(); });
  $("avalia").hidden = !f.aparelho_entrada;
  if (f.aparelho_entrada) {
    $("avaliaQual").textContent = "(" + f.aparelho_entrada + ")";
    C.porDinheiro("a_troca", numero(cf.aparelho_entrada_valor || f.aparelho_entrada_valor));
  }
  $("confQuem").textContent = cf.conferido_por
    ? "Conferido por " + cf.conferido_por + (cf.conferido_em ? " em " + C.dataHora(cf.conferido_em) : "")
    : "Fica salva para a equipe toda ver";
  $("aObs").value = f.observacao || "";

  var decidida = ["aprovado", "contraproposta", "recusado"].indexOf(f.status) > -1;
  var podeDecidir = EU.papel === "admin" || EU.pode_decidir;
  $("decide").hidden = decidida || !podeDecidir;
  $("semPermissao").hidden = decidida || podeDecidir;
  $("reply").hidden = true;
  $("jaDecidido").hidden = !decidida;
  if (decidida) {
    $("jaDecidido").textContent = rotulo(f.status) + " por " + (f.decidido_por || "—") + " em " +
      C.dataHora(f.decidido_em || f.criado_em) +
      (f.limite_aprovado ? " · aprovado " + C.brl(f.limite_aprovado) : "") + ".";
  }
  analisar(false);

  if (!f.visto) {
    Loja.salvar(f.id, { visto: true }).then(function (x) { if (x) { atual = x; atualizarNaLista(x); } })
      .catch(function () {});
  }
}

/* =====================================================================
   8. DECISAO E MENSAGEM PARA O CLIENTE
   ===================================================================== */
var decisaoEscolhida = null;

function condicoes() {
  var valor = C.valorDe("d_valor"), entrada = C.valorDe("d_entrada");
  var prazo = Math.max(1, parseInt(C.digitos($("d_prazo").value), 10) || 1);
  var parcela = P.parcelaPrice(Math.max(0, valor - entrada), prazo, CFG_POL.juros_mes);
  return { valor: valor, entrada: entrada, prazo: prazo, parcela: parcela };
}
function pintarParcela() {
  var c = condicoes();
  $("d_parcela").value = c.prazo + "x de " + C.brl(c.parcela);
  return c;
}
var MSG = {
  aprovado: function () {
    return "Olá, tudo bem? 😊 Temos uma ótima notícia!\n\n" +
      "Sua ficha de crediário na *Tecno Cell foi APROVADA!* 🎉\n\n" +
      "Você está a um passo de conquistar seu novo aparelho! 📱\n\n" +
      "Para finalizar a compra, basta comparecer à loja com seu documento original. " +
      "A retirada deverá ser realizada pelo titular da ficha.\n\n" +
      "Qual o melhor dia e horário para você vir? Estamos te esperando! 💚";
  },
  recusado: function () {
    return "Olá, tudo bem? 😊\n\n" +
      "Finalizamos a análise da sua ficha e, neste momento, não conseguimos liberar o crediário " +
      "nas condições solicitadas.\n\n" +
      "Mas não queremos que você desista de conquistar seu novo aparelho! 📱\n\n" +
      "Temos outras possibilidades:\n\n" +
      "💰 Uma entrada maior, sujeita a nova análise.\n" +
      "💳 Condições especiais no cartão.\n" +
      "👥 Compra por outro titular, mediante análise e presença dele na loja.\n\n" +
      "Também podemos manter seu cadastro e, com sua autorização, avisar você sobre novas " +
      "oportunidades e condições especiais.\n\n" +
      "Queremos muito ter você como cliente da Tecno Cell. " +
      "Vamos juntos encontrar a melhor condição para você! 💚";
  }
};
function decidir(tipo) {
  if (!atual || !ultimo) return;
  decisaoEscolhida = tipo;
  var r = ultimo;
  $("condicoes").hidden = tipo === "recusado";
  if (tipo === "aprovado") {
    C.porDinheiro("d_valor", atual.valor);
    C.porDinheiro("d_entrada", Math.max(r.entrada_total, r.entrada_minima));
    $("d_prazo").value = Math.min(atual.parcelas, r.prazo_max);
  }
  var c = pintarParcela();
  $("replyLab").textContent = tipo === "aprovado" ? "Mensagem de aprovação" : "Mensagem de recusa";
  $("replyTxt").value = MSG[tipo](atual, c);
  $("reply").hidden = false;
  $("replyNota").textContent = AUTO_WA
    ? "Ao confirmar, esta mensagem sai sozinha no WhatsApp do cliente."
    : "Ao confirmar, a decisão fica registrada e o WhatsApp do cliente abre com a mensagem pronta.";
  var bw = $("btnWa");
  bw.className = AUTO_WA ? "btn btn-ghost" : "btn btn-wa";
  bw.textContent = AUTO_WA ? "Prefiro mandar eu mesmo no WhatsApp" : "Abrir no WhatsApp e mandar eu mesmo";
  atualizarWa();
  $("reply").scrollIntoView({ behavior: "smooth", block: "center" });
}
function atualizarWa() {
  $("btnWa").href = C.waHref(atual && atual.telefone, $("replyTxt").value);
}
function confirmar() {
  if (!atual || !decisaoEscolhida) return;
  var b = $("btnConfirmar");
  b.disabled = true; b.textContent = "Salvando...";
  var c = condicoes();
  var patch = {
    status: decisaoEscolhida, mensagem_enviada: $("replyTxt").value,
    conferencia: conf ? conf.ler() : atual.conferencia,
    score: ultimo.score, faixa: ultimo.faixa, decisao_sugerida: ultimo.decisao,
    limite_sugerido: ultimo.limite, politica_versao: ultimo.versao,
    comprometimento: ultimo.comprometimento,
    visto: true, observacao: $("aObs").value || null
  };
  if (decisaoEscolhida !== "recusado") {
    patch.limite_aprovado = c.valor - c.entrada;
    patch.entrada_exigida = c.entrada;
    patch.prazo_aprovado = c.prazo;
    patch.parcela_calc = Math.round(c.parcela * 100) / 100;
  }
  Loja.salvar(atual.id, patch).then(function (f) {
    atual = f || atual; atualizarNaLista(atual);
    $("reply").hidden = true; $("decide").hidden = true;
    $("jaDecidido").hidden = false;
    $("jaDecidido").textContent = rotulo(decisaoEscolhida) + " registrado" +
      (AUTO_WA ? ". Mensagem enviada no WhatsApp do cliente." : ". Agora mande a mensagem no WhatsApp.");
    var st = $("aStatus"); st.className = "pill sm " + classe(decisaoEscolhida);
    st.textContent = rotulo(decisaoEscolhida);
    C.toast(rotulo(decisaoEscolhida) + " · " + C.primeiro(atual.nome));
    if (!AUTO_WA) window.open(C.waHref(atual.telefone, patch.mensagem_enviada), "_blank", "noopener");
  }).catch(function (e) {
    C.toast("Não deu para salvar: " + erroSupabase(e));
  }).then(function () {
    b.disabled = false; b.textContent = "Confirmar e avisar o cliente";
  });
}

/* =====================================================================
   9. AJUSTES
   ===================================================================== */
function mostrarRegras() {
  $("s_teto").value = CFG_POL.teto_renda_pct;
  $("s_juros").value = CFG_POL.juros_mes ? String(CFG_POL.juros_mes).replace(".", ",") : "";
  C.porDinheiro("s_1a", CFG_POL.primeira_compra_teto);
  C.porDinheiro("s_teto_abs", CFG_POL.teto_absoluto);
  $("s_prazo").value = CFG_POL.prazo_max;
  $("s_whats").value = REGRAS.loja_whats || "";
}
function salvarRegras() {
  var politica = Object.assign({}, CFG_POL, {
    teto_renda_pct: parseInt(C.digitos($("s_teto").value), 10) || 30,
    juros_mes: C.dinheiro($("s_juros").value) || 0,
    primeira_compra_teto: C.valorDe("s_1a") || CFG_POL.primeira_compra_teto,
    teto_absoluto: C.valorDe("s_teto_abs") || CFG_POL.teto_absoluto,
    prazo_max: parseInt(C.digitos($("s_prazo").value), 10) || 12
  });
  var v = {
    teto_pct: politica.teto_renda_pct,
    juros_mes: politica.juros_mes,
    loja_whats: C.digitos($("s_whats").value),
    painel_url: location.href.split("#")[0],
    politica: politica
  };
  CFG_POL = politica;
  Loja.salvarRegras(v).then(function () {
    REGRAS = Object.assign(REGRAS, v); CFG_POL = L.politicaDe(REGRAS); mostrarRegras();
    if (atual) analisar(false);
    C.toast("Regras salvas");
  }).catch(function (e) { C.toast("Não salvou: " + erroSupabase(e)); });
}
function mostrarIntegracoes(i) {
  i = i || {};
  $("i_tgtoken").value = i.telegram_token || "";
  $("i_tgchat").value = i.telegram_chat || "";
  $("i_prov").value = i.wa_provider || "";
  $("i_waurl").value = i.wa_url || "";
  $("i_watoken").value = i.wa_token || "";
  $("i_auto").checked = i.enviar_auto !== false;
  $("i_notifwa").checked = !!i.notificar_admin_wa;
  $("i_adminwa").value = i.admin_whats || "";
}
function salvarIntegracoes() {
  var v = {
    telegram_token: $("i_tgtoken").value.trim() || null,
    telegram_chat: C.digitos($("i_tgchat").value) || null,
    wa_provider: $("i_prov").value || "",
    wa_url: $("i_waurl").value.trim() || null,
    wa_token: $("i_watoken").value.trim() || null,
    enviar_auto: $("i_auto").checked,
    notificar_admin_wa: $("i_notifwa").checked,
    admin_whats: C.digitos($("i_adminwa").value) || null
  };
  Loja.salvarIntegracoes(v).then(function () {
    $("integraNota").textContent = "Salvo. Agora toque em “Mandar aviso de teste agora”.";
    Loja.envioAutomatico().then(function (x) { AUTO_WA = x; });
    C.toast("Configuração salva");
  }).catch(function (e) { $("integraNota").textContent = "Não salvou: " + erroSupabase(e); });
}

/* =====================================================================
   10. LIGACAO DOS BOTOES
   ===================================================================== */
C.ligarDinheiro($("a_troca"));
$("a_troca").onmoney = function () { analisar(); };
["d_valor", "d_entrada"].forEach(function (id) {
  C.ligarDinheiro($(id));
  $(id).onmoney = pintarParcela;   /* so recalcula a parcela: o texto do cliente nao se mexe */
});
$("d_prazo").addEventListener("input", pintarParcela);
$("replyTxt").addEventListener("input", atualizarWa);
$("dAprova").addEventListener("click", function () { decidir("aprovado"); });
$("dRecusa").addEventListener("click", function () { decidir("recusado"); });
$("btnConfirmar").addEventListener("click", confirmar);
$("btnCancelar").addEventListener("click", function () { $("reply").hidden = true; decisaoEscolhida = null; });
$("btnObs").addEventListener("click", function () {
  if (!atual) return;
  Loja.salvar(atual.id, { observacao: $("aObs").value || null })
    .then(function () { C.toast("Anotação salva"); })
    .catch(function (e) { C.toast("Não salvou: " + erroSupabase(e)); });
});
$("btnAssumir").addEventListener("click", function () {
  if (!atual || !EU) return;
  var b = $("btnAssumir"); b.disabled = true;
  Loja.salvar(atual.id, { atendente: EU.nome, assumida_em: new Date().toISOString() })
    .then(function (f) {
      if (f) { atual = f; atualizarNaLista(f); abrirFicha(f.id); }
      C.toast("Cliente assumido por " + EU.nome);
    })
    .catch(function (e) { C.toast("Não deu: " + erroSupabase(e)); })
    .then(function () { b.disabled = false; });
});
$("btnVoltar").addEventListener("click", function () { atual = null; ver("novas"); });
Array.prototype.forEach.call($("tabs").children, function (b) {
  b.addEventListener("click", function () { ver(b.dataset.v); });
});
$("btnEntrar").addEventListener("click", entrar);
$("senha").addEventListener("keydown", function (e) { if (e.key === "Enter") entrar(); });
$("btnNotif").addEventListener("click", pedirNotificacao);
$("btnRegras").addEventListener("click", salvarRegras);
$("btnIntegra").addEventListener("click", salvarIntegracoes);
$("btnTestar").addEventListener("click", function () {
  $("integraNota").textContent = "Enviando teste...";
  Loja.testarAviso().then(function (r) { $("integraNota").textContent = r; })
    .catch(function (e) { $("integraNota").textContent = "Não enviou: " + erroSupabase(e); });
});
$("btnSair").addEventListener("click", function () {
  Loja.sair().then(function () { location.reload(); });
});
$("btnExemplo").addEventListener("click", function () {
  LOCAL.exemplo().then(function () { carregar(false); C.toast("Ficha de exemplo criada"); });
});
function copiarLink() { C.copiar(linkPublico()); }
$("btnCopiarLink").addEventListener("click", copiarLink);
$("btnCopiarLink2").addEventListener("click", copiarLink);
$("btnLink").href = linkPublico();

/* =====================================================================
   11. ARRANQUE
   ===================================================================== */
montarLogin();
Loja.perfil().then(function (p) {
  if (p) { EU = p; iniciarApp(); }
  else { $("telaLogin").hidden = false; }
}).catch(function () { $("telaLogin").hidden = false; });

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js").catch(function () {});
}
})();
