/* =====================================================================
   CONFERENCIA - as perguntas que decidem a venda.
   Mesmo bloco na tela da vendedora e no painel do dono.
   ===================================================================== */
(function (global) {
"use strict";
var P = global.POLITICA;

var PERGUNTAS = [
  { k: "doc_conferido", t: "O documento confere com o cliente que está na sua frente?",
    s: "RG ou CNH original na mão — foto no celular não vale" },
  { k: "titular_ok", t: "A compra é para o próprio cliente?",
    s: "Se for para outra pessoa, a ficha tem que ser no nome dela" },
  { k: "selfie_ok", t: "Você tirou a selfie do cliente segurando o documento?",
    s: "Guarde junto da ficha. Resolve quase toda discussão depois" },
  { k: "comprovante_residencia", t: "O cliente trouxe comprovante de endereço?",
    s: "Conta de luz, água ou internet dos últimos 60 dias" }
];

function cria(tag, cls, txt) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt != null) e.textContent = txt;
  return e;
}
function select(id, lista, valor) {
  var s = cria("select"); s.id = id;
  (P.OPCOES[lista] || []).forEach(function (par) {
    var o = cria("option", null, par[1]); o.value = par[0];
    if (par[0] === valor) o.selected = true;
    s.appendChild(o);
  });
  return s;
}
function campo(rotulo, dentro, dica) {
  var l = cria("label", "f");
  var sp = cria("span", null, rotulo);
  if (dica) { var em = cria("em", null, " " + dica); sp.appendChild(em); }
  l.appendChild(sp); l.appendChild(dentro);
  return l;
}

/* monta o bloco dentro de um elemento e devolve { ler, valores } */
function montar(alvo, valores, aoMudar) {
  valores = valores || {};
  var resp = {};
  alvo.innerHTML = "";
  var caixa = cria("div", "fields");

  PERGUNTAS.forEach(function (q) {
    var atual = valores[q.k];
    resp[q.k] = atual === true ? "sim" : atual === false ? "nao" : null;
    var p = cria("div", "pergunta");
    p.appendChild(cria("b", null, q.t));
    p.appendChild(cria("small", null, q.s));
    var sn = cria("div", "sn");
    [["sim", "SIM"], ["nao", "NÃO"]].forEach(function (par) {
      var b = cria("button", null, par[1]);
      b.type = "button"; b.dataset.v = par[0];
      b.setAttribute("aria-pressed", resp[q.k] === par[0] ? "true" : "false");
      b.addEventListener("click", function () {
        resp[q.k] = par[0];
        Array.prototype.forEach.call(sn.children, function (c) {
          c.setAttribute("aria-pressed", c === b ? "true" : "false");
        });
        if (aoMudar) aoMudar();
      });
      sn.appendChild(b);
    });
    p.appendChild(sn);
    caixa.appendChild(p);
  });

  caixa.appendChild(campo("Comprovante de renda que ele trouxe",
    select("cf_compr", "comprovante_renda", valores.comprovante_renda || "nenhum")));
  caixa.appendChild(campo("Histórico na loja",
    select("cf_hist", "historico_loja", valores.historico_loja || "novo")));

  var refs = cria("select"); refs.id = "cf_refs";
  [["0", "Nenhuma ainda"], ["1", "1 confirmada"], ["2", "2 confirmadas"]].forEach(function (par) {
    var o = cria("option", null, par[1]); o.value = par[0];
    if (String(valores.referencias_ok || 0) === par[0]) o.selected = true;
    refs.appendChild(o);
  });
  caixa.appendChild(campo("Referências confirmadas por telefone", refs));

  /* SPC / Serasa */
  var pb = cria("div", "pergunta");
  pb.appendChild(cria("b", null, "Você consultou o CPF do cliente no SPC/Serasa?"));
  pb.appendChild(cria("small", null, "Sem isso a análise fica no escuro"));
  var snb = cria("div", "sn");
  resp.bureau_consultado = valores.bureau_consultado === true ? "sim"
                         : valores.bureau_consultado === false ? "nao" : null;
  [["sim", "SIM"], ["nao", "NÃO"]].forEach(function (par) {
    var b = cria("button", null, par[1]);
    b.type = "button"; b.dataset.v = par[0];
    b.setAttribute("aria-pressed", resp.bureau_consultado === par[0] ? "true" : "false");
    b.addEventListener("click", function () {
      resp.bureau_consultado = par[0];
      Array.prototype.forEach.call(snb.children, function (c) {
        c.setAttribute("aria-pressed", c === b ? "true" : "false");
      });
      caixaBureau.hidden = par[0] !== "sim";
      if (aoMudar) aoMudar();
    });
    snb.appendChild(b);
  });
  pb.appendChild(snb);
  caixa.appendChild(pb);

  var caixaBureau = cria("div", "fields");
  caixaBureau.style.marginTop = "13px";
  caixaBureau.hidden = resp.bureau_consultado !== "sim";
  var linha = cria("div", "row2");
  var sc = cria("input"); sc.id = "cf_score"; sc.type = "tel"; sc.className = "num";
  sc.inputMode = "numeric"; sc.placeholder = "ex.: 620";
  sc.value = valores.bureau_score == null ? "" : valores.bureau_score;
  linha.appendChild(campo("Score", sc, "(0 a 1000)"));
  linha.appendChild(campo("Situação", select("cf_restr", "bureau_restricao",
    valores.bureau_restricao || "nenhuma")));
  caixaBureau.appendChild(linha);
  caixa.appendChild(caixaBureau);

  /* o que apareceu nas consultas - fica so aqui dentro, o cliente nunca ve */
  var notas = cria("div", "fields");
  notas.style.marginTop = "14px";
  var tituloNotas = cria("div", "divisor", "Anotações da consulta (interno)");
  notas.appendChild(tituloNotas);

  var tSpc = cria("textarea"); tSpc.id = "cf_spc_notas";
  tSpc.placeholder = "O que apareceu no SPC/Serasa: quantas anotações, de quem, valor, se já pagou...";
  tSpc.style.minHeight = "80px";
  tSpc.value = valores.spc_notas || "";
  notas.appendChild(campo("O que apareceu na consulta", tSpc));

  var tLojas = cria("textarea"); tLojas.id = "cf_lojas";
  tLojas.placeholder = "Ex.: liguei na Ótica Central — paga certinho. Loja do Zé — atrasou 2x mas quitou.";
  tLojas.style.minHeight = "80px";
  tLojas.value = valores.lojas_consultadas || "";
  notas.appendChild(campo("Lojas e pessoas que você consultou", tLojas));

  caixa.appendChild(notas);
  alvo.appendChild(caixa);
  alvo.addEventListener("input", function () { if (aoMudar) aoMudar(); });
  alvo.addEventListener("change", function () { if (aoMudar) aoMudar(); });

  function ler() {
    var el = function (id) { return document.getElementById(id); };
    var consultou = resp.bureau_consultado === "sim";
    var score = consultou && el("cf_score") && el("cf_score").value
      ? parseInt(String(el("cf_score").value).replace(/\D/g, ""), 10) : null;
    function simNaoOuNada(v) { return v ? v === "sim" : undefined; }
    return {
      doc_conferido: simNaoOuNada(resp.doc_conferido),
      doc_respondido: !!resp.doc_conferido,
      titular_ok: simNaoOuNada(resp.titular_ok),
      terceiro: resp.titular_ok === "nao",
      titular_respondido: !!resp.titular_ok,
      selfie_ok: resp.selfie_ok === "sim",
      comprovante_residencia: resp.comprovante_residencia === "sim",
      comprovante_renda: el("cf_compr") ? el("cf_compr").value : "nenhum",
      historico_loja: el("cf_hist") ? el("cf_hist").value : "novo",
      referencias_ok: el("cf_refs") ? parseInt(el("cf_refs").value, 10) || 0 : 0,
      bureau_consultado: consultou,
      bureau_respondido: !!resp.bureau_consultado,
      bureau_score: score,
      bureau_restricao: consultou && el("cf_restr") ? el("cf_restr").value : "nenhuma",
      spc_notas: el("cf_spc_notas") ? el("cf_spc_notas").value.trim() : "",
      lojas_consultadas: el("cf_lojas") ? el("cf_lojas").value.trim() : ""
    };
  }
  return { ler: ler };
}

global.CONFERENCIA = { montar: montar, PERGUNTAS: PERGUNTAS };
})(window);
