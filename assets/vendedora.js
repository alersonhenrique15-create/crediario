/* =====================================================================
   FICHA NO BALCAO - a vendedora preenche, a politica analisa na hora
   e o Alerson recebe so a decisao para bater o martelo.
   ===================================================================== */
(function () {
"use strict";
var C = window.CRED, $ = C.$, P = window.POLITICA, L = window.LOJA, Loja = L.Loja;
var EU = null, CFG_POL = P.PADRAO, passo = 1, enviando = false, ultimo = null, hist = null;

/* ---------- listas ---------- */
function encher(id, lista, vazio) {
  var el = $(id); if (!el) return;
  el.innerHTML = "";
  if (vazio) { var o = document.createElement("option"); o.value = ""; o.textContent = vazio; el.appendChild(o); }
  (P.OPCOES[lista] || []).forEach(function (par) {
    var op = document.createElement("option");
    op.value = par[0]; op.textContent = par[1]; el.appendChild(op);
  });
}
encher("f_moradia", "moradia", "Escolha");
encher("f_vinc", "tipo_renda", "Escolha");
encher("f_tempo", "tempo_emprego", "Escolha");


/* ---------- seletores de aparelho ---------- */
var apar = window.APARELHO.montar($("f_aparelho"), {
  comPreco: false, rotulo: "Marca",
  aoMudar: function (a) {
    if (a.preco && a.completo && !(C.valorDe("f_valor") > 0)) C.porDinheiro("f_valor", a.preco);
    avaliar();
  }
});
var aparTroca = null;

/* ---------- conferencia (bloco compartilhado com o painel) ---------- */
var conf = window.CONFERENCIA.montar($("conf"), {}, function () { avaliar(); });

/* ---------- mascaras e parcelas ---------- */
["f_fone"].forEach(function (id) { $(id).addEventListener("input", function () { this.value = C.mascFone(this.value); }); });
$("f_cpf").addEventListener("input", function () { this.value = C.mascCpf(this.value); });
$("f_nasc").addEventListener("input", function () { this.value = C.mascData(this.value); });
["f_renda", "f_outras", "f_valor", "f_entrada", "f_trocaValor", "f_cabe"].forEach(function (id) { C.ligarDinheiro($(id)); });
$("f_troca").addEventListener("change", function () {
  var sim = this.value === "sim";
  $("f_trocaBox").hidden = !sim;
  if (sim && !aparTroca) {
    aparTroca = window.APARELHO.montar($("f_trocaApar"), { rotulo: "Marca do usado",
      aoMudar: function () { avaliar(); } });
  }
  if (!sim) { C.porDinheiro("f_trocaValor", 0); if (aparTroca) aparTroca.limpar(); }
  avaliar();
});
function trocaTexto() {
  if ($("f_troca").value !== "sim") return null;
  var a = aparTroca ? aparTroca.ler().texto : "";
  return [a || "aparelho usado", $("f_trocaEstado").value].filter(Boolean).join(" · ");
}

var PARC = [3, 4, 5, 6, 8, 10, 12], parcSel = 10;
PARC.forEach(function (n) {
  var b = document.createElement("button");
  b.type = "button"; b.className = "chip"; b.textContent = n + "x";
  b.setAttribute("aria-pressed", n === parcSel ? "true" : "false");
  b.addEventListener("click", function () {
    parcSel = n;
    Array.prototype.forEach.call($("f_parc").children, function (c) {
      c.setAttribute("aria-pressed", c === b ? "true" : "false");
    });
    avaliar();
  });
  $("f_parc").appendChild(b);
});

document.addEventListener("input", function (e) {
  if (e.target && e.target.removeAttribute) e.target.removeAttribute("aria-invalid");
  avaliar();
});
document.addEventListener("change", avaliar);

/* ---------- dados ---------- */
function conferencia() {
  var c = conf.ler();
  c.conferido_por = EU ? EU.nome : "";
  c.conferido_em = new Date().toISOString();
  return c;
}
function paraMotor() {
  var cf = conferencia();
  return Object.assign({
    renda: C.valorDe("f_renda"), outras_parcelas: C.valorDe("f_outras"),
    valor: C.valorDe("f_valor"), entrada: C.valorDe("f_entrada"), parcelas: parcSel,
    aparelho_entrada: trocaTexto(),
    aparelho_entrada_valor: $("f_troca").value === "sim" ? C.valorDe("f_trocaValor") : 0,
    parcela_desejada: C.valorDe("f_cabe"),
    tipo_renda: $("f_vinc").value, tempo_emprego: $("f_tempo").value, moradia: $("f_moradia").value
  }, cf);
}

/* ---------- avaliacao ao vivo ---------- */
function avaliar() {
  var r = P.avaliar(paraMotor(), CFG_POL);
  ultimo = r;
  var temCompra = C.valorDe("f_renda") > 0 &&
                  (C.valorDe("f_valor") > 0 || C.valorDe("f_cabe") > 0);
  $("veredito").hidden = (passo === 5);
  $("vScore").innerHTML = (temCompra ? r.score : "—") + "<small>/1000</small>";
  $("vFaixa").className = "pill sm " + (temCompra ? ("p-" + r.cor) : "p-idle");
  $("vFaixa").textContent = temCompra ? ("Faixa " + r.faixa) : "—";
  $("vDec").textContent = temCompra ? r.rotulo : "Preenchendo…";
  $("vSub").textContent = temCompra
    ? ("Parcela " + C.brl(r.parcela) + " · " + (r.comprometimento || 0) + "% da renda · limite " + C.brl(r.limite))
    : "a análise aparece conforme você preenche";
  var pc = r.poder_compra;
  $("achadoCabe").hidden = !(pc && passo === 3);
  if (pc && passo === 3) {
    $("achadoCabe").className = "achado" + (pc.cabe_no_teto ? " bom" : " ruim");
    $("achadoCabe").innerHTML = pc.cabe_no_teto
      ? "Com <b>" + C.brl(pc.quer) + " por mês</b> ele leva um aparelho de até <b>" +
        C.brl(pc.leva_ate) + "</b> em " + pc.prazo + "x."
      : "Ele diz que cabe <b>" + C.brl(pc.quer) + "</b>, mas pela renda o teto é <b>" +
        C.brl(r.parcela_max) + "</b>. Confirme se sobra isso mesmo todo mês.";
  }
  if (temCompra && passo === 3 && C.valorDe("f_valor") > 0) {
    $("achadoCompra").hidden = false;
    $("achadoCompra").className = "achado" + (r.decisao === "aprovar" ? " bom" : r.decisao === "recusar" ? " ruim" : "");
    $("achadoCompra").innerHTML = "<b>" + C.brl(r.parcela) + "</b> por mês em " + parcSel + "x · " +
      "compromete <b>" + (r.comprometimento || 0) + "%</b> da renda. " +
      (r.financiado > r.limite ? "A política libera <b>" + C.brl(r.limite) + "</b> de crediário para esse perfil."
                               : "Dentro do limite deste cliente.");
  }
  if (passo === 5) desenharResultado(r);
  return r;
}

/* ---------- passos ---------- */
var NOMES = ["Quem é o cliente", "De onde vem o dinheiro", "O que ele quer levar",
             "Conferência", "A análise"];
function irPara(n) {
  if (n > passo && !validar(passo)) return;
  passo = n;
  for (var i = 1; i <= 5; i++) $("p" + i).hidden = i !== n;
  Array.prototype.forEach.call($("passos").children, function (el, i) {
    if (i < n) el.dataset.on = "1"; else delete el.dataset.on;
  });
  $("passoNome").textContent = "Passo " + n + " de 5 · " + NOMES[n - 1];
  window.scrollTo(0, 0);
  avaliar();
}
function erro(id, msg) { var e = $(id); e.textContent = msg; e.hidden = false; }
function validar(n) {
  if (n === 1) {
    $("e1").hidden = true;
    if (!C.cpfValido($("f_cpf").value)) { erro("e1", "CPF inválido. Confira com o documento."); $("f_cpf").setAttribute("aria-invalid", "true"); return false; }
    if ($("f_nome").value.trim().split(/\s+/).length < 2) { erro("e1", "Escreva o nome completo."); return false; }
    if (C.digitos($("f_fone").value).length < 10) { erro("e1", "Confira o WhatsApp (DDD + número)."); return false; }
    if (!$("f_moradia").value) { erro("e1", "Diga como é a moradia dele."); return false; }
    return true;
  }
  if (n === 2) {
    $("e2").hidden = true;
    if (!$("f_vinc").value) { erro("e2", "Escolha o tipo de renda."); return false; }
    if (!$("f_tempo").value) { erro("e2", "Escolha o tempo de trabalho."); return false; }
    if (!(C.valorDe("f_renda") > 0)) { erro("e2", "Sem a renda não dá para analisar."); return false; }
    return true;
  }
  if (n === 3) {
    $("e3").hidden = true;
    if (!(C.valorDe("f_cabe") > 0) && !(C.valorDe("f_valor") > 0)) {
      erro("e3", "Preencha pelo menos quanto cabe por mês, ou o valor do aparelho.");
      return false;
    }
    if (C.valorDe("f_valor") > 0 && C.valorDe("f_entrada") > C.valorDe("f_valor")) {
      erro("e3", "A entrada não pode ser maior que o valor do aparelho."); return false;
    }
    return true;
  }
  if (n === 4) {
    $("e4").hidden = true;
    var c = conf.ler();
    if (!c.doc_respondido) { erro("e4", "Responda se conferiu o documento com foto."); return false; }
    if (!c.titular_respondido) { erro("e4", "Responda se a compra é para ela mesma."); return false; }
    if (!c.bureau_respondido) { erro("e4", "Responda se consultou o SPC/Serasa."); return false; }
    return true;
  }
  return true;
}
Array.prototype.forEach.call(document.querySelectorAll("[data-vai]"), function (b) {
  b.addEventListener("click", function () { irPara(parseInt(b.dataset.vai, 10)); });
});

/* ---------- resultado ---------- */
function desenharResultado(r) {
  $("rScore").innerHTML = r.score + "<small>/1000</small>";
  $("rPill").className = "pill p-" + r.cor;
  $("rPill").textContent = r.rotulo;
  $("rFaixa").textContent = "Faixa " + r.faixa + " · " + r.faixa_rotulo;

  var linhas = [
    ["Aparelho", C.valorDe("f_valor") > 0
        ? ((apar.ler().texto || "não informado") + " · " + C.brl(C.valorDe("f_valor")))
        : "ainda não escolheu"],
    ["Entrada", C.brl(r.entrada_total) +
       (r.entrada_aparelho > 0 ? " (" + C.brl(r.entrada_dinheiro) + " + aparelho " +
        C.brl(r.entrada_aparelho) + ")" : "")],
    ["Fica em", parcSel + "x de " + C.brl(r.parcela)],
    ["Disse que cabe", r.poder_compra ? C.brl(r.poder_compra.quer) + " por mês" : ""],
    ["Da renda", (r.comprometimento == null ? "—" : r.comprometimento + "%") +
                 " (seu teto é " + CFG_POL.teto_renda_pct + "%)"],
    ["Crediário que a política libera", C.brl(r.limite) + " — mandou " + r.limite_motivo],
    ["Entrada mínima", r.entrada_minima > 0 ? C.brl(r.entrada_minima) : "não precisa"]
  ];
  var dl = $("rNumeros"); dl.innerHTML = "";
  linhas.forEach(function (x) {
    var d = document.createElement("div"), dt = document.createElement("dt"), dd = document.createElement("dd");
    dt.textContent = x[0]; dd.textContent = x[1]; d.appendChild(dt); d.appendChild(dd); dl.appendChild(d);
  });

  var cp = r.contraproposta;
  $("rProposta").hidden = !cp;
  if (cp) {
    $("rPropostaTxt").innerHTML = "Entrada de <b>" + C.brl(cp.entrada) + "</b> e o resto em <b>" +
      cp.prazo + "x de " + C.brl(cp.parcela) + "</b>.";
    $("rPropostaOu").textContent = "Ou levar um aparelho de até " + C.brl(cp.alternativa_valor) +
      " sem entrada, em " + cp.prazo + "x de " + C.brl(cp.alternativa_parcela) + ".";
  }

  [["cBloqueios", "rBloqueios", r.bloqueios], ["cAlertas", "rAlertas", r.alertas],
   ["cDicas", "rDicas", r.recomendacoes]].forEach(function (x) {
    $(x[0]).hidden = !x[2].length;
    var ul = $(x[1]); ul.innerHTML = "";
    x[2].forEach(function (t) { var li = document.createElement("li"); li.textContent = t; ul.appendChild(li); });
  });

  var box = $("rPontos"); box.innerHTML = "";
  r.blocos.forEach(function (b) {
    var d = document.createElement("div"); d.className = "pb";
    d.innerHTML = '<b></b><span></span><div class="tr"><i></i></div><small></small>';
    d.querySelector("b").textContent = b.nome;
    d.querySelector("span").textContent = b.pontos + "/" + b.max;
    var i = d.querySelector("i");
    i.style.width = Math.round(b.pontos / b.max * 100) + "%";
    i.style.background = b.pontos / b.max >= 0.66 ? "var(--ok)" : b.pontos / b.max >= 0.33 ? "var(--warn)" : "var(--bad)";
    d.querySelector("small").textContent = b.detalhe;
    box.appendChild(d);
  });
}

/* ---------- CPF ja conhecido ---------- */
var tCpf, ultimoCpf = "";
$("f_cpf").addEventListener("input", function () {
  clearTimeout(tCpf);
  var cpf = C.digitos(this.value);
  if (cpf === ultimoCpf) return;            /* nao consulta o mesmo CPF duas vezes */
  ultimoCpf = "";
  $("achadoCpf").hidden = true;
  if (cpf.length !== 11 || !C.cpfValido(cpf)) return;
  ultimoCpf = cpf;
  tCpf = setTimeout(function () {
    Loja.historicoCpf(cpf).then(function (h) {
      hist = h || {};
      var c = hist.cliente, partes = [], classe = "achado";

      /* cadastro que ja existe no sistema da loja: preenche o que estiver vazio */
      if (c) {
        if (c.nome && !$("f_nome").value) $("f_nome").value = c.nome;
        if (c.telefone && !C.digitos($("f_fone").value)) $("f_fone").value = C.mascFone(c.telefone);
        if (c.nascimento && !$("f_nasc").value) {
          var d = String(c.nascimento).slice(0, 10).split("-");
          if (d.length === 3) $("f_nasc").value = d[2] + "/" + d[1] + "/" + d[0];
        }
        if (!$("f_end").value) {
          $("f_end").value = [c.endereco, c.cidade, c.estado].filter(Boolean).join(", ");
        }
        partes.push("<b>Já é cliente da loja: " + c.nome + ".</b> Preenchi o que estava no cadastro — " +
                    "confira tudo com o documento na mão.");
        classe = "achado bom";
      }

      /* o que esse CPF ja fez de crediario aqui */
      if (hist.fichas) {
        partes.push("Já passou por aqui " + hist.fichas + " vez" + (hist.fichas > 1 ? "es" : "") +
          " no crediário: " + hist.aprovadas + " aprovada" + (hist.aprovadas === 1 ? "" : "s") +
          ", " + hist.recusadas + " recusada" + (hist.recusadas === 1 ? "" : "s") +
          (hist.abertas ? ", " + hist.abertas + " em aberto" : "") +
          (hist.ultima ? " (última em " + C.dataHora(hist.ultima) + ")" : "") + ".");
        if (hist.recusadas) classe = "achado ruim";
      } else if (!c) {
        partes.push("<b>Cliente novo aqui.</b> Primeira compra tem teto menor — é a regra que segura o prejuízo.");
      } else {
        partes.push("Nunca fez crediário com a gente: para a análise, conta como primeira compra.");
      }

      $("achadoCpf").className = classe;
      $("achadoCpf").innerHTML = partes.join(" ");
      $("achadoCpf").hidden = false;
      avaliar();
    }).catch(function () {});
  }, 400);
});

/* ---------- enviar ---------- */
$("btnEnviar").addEventListener("click", function () {
  if (enviando) return;
  if (!validar(1) || !validar(2) || !validar(3) || !validar(4)) { C.toast("Falta preencher alguma coisa"); return; }
  var r = avaliar();
  var b = $("btnEnviar");
  enviando = true; b.disabled = true; b.textContent = "Enviando...";
  $("e5").hidden = true;
  var carga = {
    nome: $("f_nome").value.trim(), cpf: C.digitos($("f_cpf").value),
    nascimento: $("f_nasc").value, telefone: C.digitos($("f_fone").value),
    endereco: $("f_end").value.trim(), mae: $("f_mae").value.trim(),
    moradia: $("f_moradia").value, vinculo: $("f_vinc").value,
    empresa: $("f_emp").value.trim(), cargo: $("f_cargo").value.trim(),
    tempo_emprego: $("f_tempo").value,
    renda: C.valorDe("f_renda"), outras_parcelas: C.valorDe("f_outras"),
    produto: apar.ler().texto || null, valor: C.valorDe("f_valor"),
    entrada: C.valorDe("f_entrada"), parcelas: parcSel,
    aparelho_entrada: trocaTexto(),
    aparelho_entrada_valor: $("f_troca").value === "sim" ? C.valorDe("f_trocaValor") : 0,
    parcela_desejada: C.valorDe("f_cabe"),
    historico_loja: conferencia().historico_loja,
    autorizou_consulta: true, origem: "vendedor", vendedor: EU ? EU.nome : "",
    observacao: $("f_obs").value.trim() || null,
    conferencia: conferencia(),
    score: r.score, faixa: r.faixa, decisao_sugerida: r.decisao,
    limite_sugerido: r.limite, entrada_exigida: r.entrada_minima,
    parcela_calc: Math.round(r.parcela * 100) / 100,
    comprometimento: r.comprometimento, politica_versao: r.versao
  };
  Loja.enviarFicha(carga).then(function (res) {
    $("protoTxt").textContent = (res && res.protocolo) || "—";
    $("p5").hidden = true; $("enviado").hidden = false;
    $("veredito").hidden = true;
    $("passos").hidden = true; $("passoNome").hidden = true;
    window.scrollTo(0, 0);
  }).catch(function (e) {
    erro("e5", (L.erroSupabase ? L.erroSupabase(e) : e.message) || "Não consegui enviar agora.");
  }).then(function () {
    enviando = false; b.disabled = false; b.textContent = "Enviar para aprovação";
  });
});
$("btnOutra").addEventListener("click", function () { location.reload(); });

/* ---------- arranque ---------- */
Loja.perfil().then(function (p) {
  if (!p) { location.href = "painel.html"; return; }
  EU = p;
  $("quemSou").textContent = p.nome;
  return Loja.regras().then(function (rg) {
    CFG_POL = L.politicaDe(rg || {});
    PARC.forEach(function (n, i) {
      $("f_parc").children[i].hidden = n > (CFG_POL.prazo_max || 12);
    });
    avaliar();
  });
}).catch(function () { location.href = "painel.html"; });
})();
