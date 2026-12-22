/* =====================================================================
   FICHA DO CLIENTE - guiada em 4 passos, feita para ser rapida no celular
   ===================================================================== */
(function () {
"use strict";
var C = window.CRED, $ = C.$, CFG = C.CFG, P = window.POLITICA;
var passo = 1, enviando = false, parcSel = 10, apar = null, aparTroca = null, temTroca = false;

/* ---------- listas ---------- */
function encher(id, lista, vazio) {
  var el = $(id); el.innerHTML = "";
  if (vazio) { var o = document.createElement("option"); o.value = ""; o.textContent = vazio; el.appendChild(o); }
  (P.OPCOES[lista] || []).forEach(function (par) {
    var op = document.createElement("option"); op.value = par[0]; op.textContent = par[1]; el.appendChild(op);
  });
}
encher("c_moradia", "moradia", "Escolha");
encher("c_vinc", "tipo_renda", "Escolha");
encher("c_tempo", "tempo_emprego", "Escolha");

/* ---------- mascaras ---------- */
["c_fone", "c_r1f", "c_r2f"].forEach(function (id) {
  $(id).addEventListener("input", function () { this.value = C.mascFone(this.value); });
});
$("c_cpf").addEventListener("input", function () { this.value = C.mascCpf(this.value); });
$("c_nasc").addEventListener("input", function () { this.value = C.mascData(this.value); });
["c_renda", "c_outras", "c_valor", "c_entrada", "c_cabe"].forEach(function (id) { C.ligarDinheiro($(id)); });
document.addEventListener("input", function (e) {
  if (e.target && e.target.removeAttribute) e.target.removeAttribute("aria-invalid");
});

/* ---------- atalhos de parcela ---------- */
[100, 150, 200, 250, 300, 400, 500].forEach(function (v) {
  var b = document.createElement("button");
  b.type = "button"; b.className = "atalho"; b.textContent = "R$ " + v;
  b.addEventListener("click", function () {
    C.porDinheiro("c_cabe", v);
    Array.prototype.forEach.call($("atalhoParcela").children, function (c) {
      c.setAttribute("aria-pressed", c === b ? "true" : "false");
    });
  });
  $("atalhoParcela").appendChild(b);
});
$("c_cabe").addEventListener("input", function () {
  Array.prototype.forEach.call($("atalhoParcela").children, function (c) {
    c.setAttribute("aria-pressed", "false");
  });
});

/* ---------- parcelas ---------- */
[4, 6, 8, 10, 12].forEach(function (n) {
  var b = document.createElement("button");
  b.type = "button"; b.className = "chip"; b.textContent = n + "x";
  b.setAttribute("aria-pressed", n === parcSel ? "true" : "false");
  b.addEventListener("click", function () {
    parcSel = n;
    Array.prototype.forEach.call($("c_parc").children, function (c) {
      c.setAttribute("aria-pressed", c === b ? "true" : "false");
    });
  });
  $("c_parc").appendChild(b);
});

/* ---------- aparelhos ---------- */
apar = window.APARELHO.montar($("c_aparelho"), {
  comPreco: true, rotulo: "Marca",
  aoMudar: function (a) {
    $("boxValor").hidden = !a.texto;
    if (a.preco && a.completo && !(C.valorDe("c_valor") > 0)) C.porDinheiro("c_valor", a.preco);
  }
});

[["sim", "SIM, tenho"], ["nao", "Não tenho"]].forEach(function (par) {
  var b = document.createElement("button");
  b.type = "button"; b.dataset.v = par[0]; b.textContent = par[1];
  b.setAttribute("aria-pressed", "false");
  b.addEventListener("click", function () {
    temTroca = par[0] === "sim";
    Array.prototype.forEach.call($("c_troca").children, function (c) {
      c.setAttribute("aria-pressed", c === b ? "true" : "false");
    });
    $("c_trocaBox").hidden = !temTroca;
    if (temTroca && !aparTroca) {
      aparTroca = window.APARELHO.montar($("c_trocaApar"), { rotulo: "Marca do seu aparelho" });
    }
  });
  $("c_troca").appendChild(b);
});

/* ---------- navegacao ---------- */
var NOMES = ["O que você quer", "Quem é você", "Onde mora e trabalha", "Quase lá"];
function ver(n) {
  if (n > passo && !valida(passo)) return;
  passo = n;
  for (var i = 1; i <= 4; i++) $("e" + i).hidden = i !== n;
  Array.prototype.forEach.call($("passos").children, function (el, i) {
    if (i < n) el.dataset.on = "1"; else delete el.dataset.on;
  });
  $("passoNome").textContent = "Passo " + n + " de 4 · " + NOMES[n - 1];
  window.scrollTo(0, 0);
}
function erro(n, msg, foco) {
  var e = $("err" + n); e.textContent = msg; e.hidden = false;
  if (foco) { var el = $(foco); el.setAttribute("aria-invalid", "true"); el.focus(); }
}
function valida(n) {
  $("err" + n).hidden = true;
  if (n === 1) {
    if (!(C.valorDe("c_cabe") > 0) && !(C.valorDe("c_valor") > 0)) {
      erro(1, "Diga quanto cabe no seu bolso por mês — é só uma ideia, dá para ajustar depois.", "c_cabe");
      return false;
    }
    if (C.valorDe("c_valor") > 0 && C.valorDe("c_entrada") > C.valorDe("c_valor")) {
      erro(1, "A entrada não pode ser maior que o valor do aparelho.", "c_entrada"); return false;
    }
    return true;
  }
  if (n === 2) {
    if ($("c_nome").value.trim().split(/\s+/).length < 2) { erro(2, "Escreva seu nome completo.", "c_nome"); return false; }
    if (!C.cpfValido($("c_cpf").value)) { erro(2, "Esse CPF não é válido. Confira os números.", "c_cpf"); return false; }
    if (C.digitos($("c_nasc").value).length !== 8) { erro(2, "Preencha sua data de nascimento.", "c_nasc"); return false; }
    if (C.digitos($("c_fone").value).length < 10) { erro(2, "Confira seu WhatsApp: precisa do DDD.", "c_fone"); return false; }
    if ($("c_mae").value.trim().split(/\s+/).length < 2) { erro(2, "Escreva o nome completo da sua mãe.", "c_mae"); return false; }
    return true;
  }
  if (n === 3) {
    if ($("c_end").value.trim().length < 8) { erro(3, "Preencha seu endereço com rua, número e bairro.", "c_end"); return false; }
    if (!$("c_moradia").value) { erro(3, "Diga como é a sua moradia.", "c_moradia"); return false; }
    if (!$("c_vinc").value) { erro(3, "Diga de onde vem sua renda.", "c_vinc"); return false; }
    if (!$("c_tempo").value) { erro(3, "Diga há quanto tempo.", "c_tempo"); return false; }
    if (!(C.valorDe("c_renda") > 0)) { erro(3, "Precisamos saber quanto você ganha por mês.", "c_renda"); return false; }
    return true;
  }
  if (n === 4) {
    if (!$("c_hist").value) { erro(4, "Diga se já comprou aqui.", "c_hist"); return false; }
    if ($("c_r1n").value.trim().length < 3) { erro(4, "Preencha o nome da primeira referência.", "c_r1n"); return false; }
    if (C.digitos($("c_r1f").value).length < 10) { erro(4, "Preencha o telefone da primeira referência.", "c_r1f"); return false; }
    if (!$("c_ok").checked) { erro(4, "Marque a autorização para a gente poder analisar."); return false; }
    return true;
  }
  return true;
}
Array.prototype.forEach.call(document.querySelectorAll("[data-vai]"), function (b) {
  b.addEventListener("click", function () { ver(parseInt(b.dataset.vai, 10)); });
});
$("btnComecar").addEventListener("click", function () {
  $("capa").hidden = true; $("form").hidden = false; window.scrollTo(0, 0);
});

/* ---------- dados ---------- */
var vend = (new URLSearchParams(location.search).get("v") || "").trim().slice(0, 20);
if (vend) {
  $("atendidoPor").textContent = "Atendimento: " + vend.charAt(0).toUpperCase() + vend.slice(1);
  $("atendidoPor").hidden = false;
}
$("rodapeCidade").textContent = CFG.cidade || "";

function trocaTexto() {
  if (!temTroca) return null;
  var a = aparTroca ? aparTroca.ler().texto : "";
  var est = $("c_trocaEstado").value;
  return [a || "aparelho usado", est].filter(Boolean).join(" · ");
}
function dados() {
  return {
    nome: $("c_nome").value.trim(), cpf: C.digitos($("c_cpf").value),
    nascimento: $("c_nasc").value, telefone: C.digitos($("c_fone").value),
    endereco: $("c_end").value.trim(), mae: $("c_mae").value.trim(),
    moradia: $("c_moradia").value, vinculo: $("c_vinc").value,
    empresa: $("c_emp").value.trim(), tempo_emprego: $("c_tempo").value,
    renda: C.valorDe("c_renda"), outras_parcelas: C.valorDe("c_outras"),
    produto: apar.ler().texto || null, valor: C.valorDe("c_valor"),
    entrada: C.valorDe("c_entrada"), parcelas: parcSel,
    parcela_desejada: C.valorDe("c_cabe"),
    aparelho_entrada: trocaTexto(),
    historico_loja: $("c_hist").value,
    ref1_nome: $("c_r1n").value.trim(), ref1_fone: $("c_r1f").value,
    ref2_nome: $("c_r2n").value.trim(), ref2_fone: $("c_r2f").value,
    autorizou_consulta: true,
    origem: vend ? "vendedor" : "link", vendedor: vend || null,
    agente: navigator.userAgent.slice(0, 120)
  };
}
function rotulo(id) { var e = $(id); return (e.options[e.selectedIndex] || {}).text || ""; }
function textoFicha(d, proto) {
  var L = ["📝 *FICHA DE CREDIÁRIO – TECNO CELL*", "*Protocolo:* " + proto, "",
    "👤 *DADOS*", "*Nome:* " + d.nome, "*CPF:* " + C.mascCpf(d.cpf), "*Nascimento:* " + d.nascimento,
    "*WhatsApp:* " + C.foneBonito(d.telefone), "*Endereço:* " + d.endereco,
    "*Moradia:* " + rotulo("c_moradia"), "*Mãe:* " + d.mae, "",
    "💼 *RENDA*", "*Tipo:* " + rotulo("c_vinc"), "*Empresa:* " + (d.empresa || "—"),
    "*Tempo:* " + rotulo("c_tempo"), "*Ganha por mês:* " + C.brl(d.renda),
    "*Já paga de parcelas:* " + C.brl(d.outras_parcelas), "",
    "📱 *COMPRA*", "*Cabe por mês:* " + C.brl(d.parcela_desejada),
    "*Aparelho:* " + (d.produto || "ainda não escolheu"),
    "*Valor:* " + (d.valor > 0 ? C.brl(d.valor) : "a definir"),
    "*Entrada:* " + C.brl(d.entrada),
    "*Dá na entrada:* " + (d.aparelho_entrada || "não"),
    "*Parcelas:* " + d.parcelas + "x", "*Já comprou aqui:* " + rotulo("c_hist"), "",
    "👥 *REFERÊNCIAS*", "*1:* " + d.ref1_nome + " – " + d.ref1_fone];
  if (d.ref2_nome) L.push("*2:* " + d.ref2_nome + " – " + d.ref2_fone);
  L.push("", "✅ Autorizo a consulta do meu CPF no SPC/Serasa.");
  return L.join("\n");
}
function protocoloLocal() {
  var d = new Date();
  return "TC-" + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0") +
         "-" + String(Math.floor(1000 + Math.random() * 9000));
}

/* ---------- enviar ---------- */
var fichaTxt = "";
$("btnEnviar").addEventListener("click", function () {
  if (enviando || !valida(4)) return;
  var d = dados(), b = $("btnEnviar");

  if (!C.Nuvem.ativa) {
    var p = protocoloLocal();
    fichaTxt = textoFicha(d, p);
    $("protoTxt2").textContent = p;
    $("btnSend").href = C.waHref(CFG.whatsLoja, fichaTxt);
    $("form").hidden = true; $("prontoWa").hidden = false; window.scrollTo(0, 0);
    return;
  }
  enviando = true; b.disabled = true; b.textContent = "Enviando...";
  C.Nuvem.rpc("enviar_ficha", { p: d }).then(function (r) {
    var proto = (r && r.protocolo) || "";
    $("protoTxt").textContent = proto;
    if (r && r.repetida) $("prontoTxt").textContent =
      "Sua ficha já havia chegado e está em análise. A resposta chega no seu WhatsApp.";
    $("btnDocs").href = C.waHref(CFG.whatsLoja,
      "Olá! Acabei de enviar minha ficha de crediário (" + proto + ").");
    $("form").hidden = true; $("pronto").hidden = false; window.scrollTo(0, 0);
  }).catch(function (e) {
    enviando = false; b.disabled = false; b.textContent = "Enviar minha ficha";
    var msg = (e && e.message) || "";
    if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) {
      msg = "Sem internet agora. Confira a conexão e toque em enviar de novo.";
    }
    erro(4, msg || "Não consegui enviar agora. Tente de novo em instantes.");
    fichaTxt = textoFicha(d, protocoloLocal());
    $("btnSend").href = C.waHref(CFG.whatsLoja, fichaTxt);
    $("prontoWa").hidden = false;
    $("prontoWa").scrollIntoView({ behavior: "smooth", block: "start" });
  });
});
$("btnCopiar").addEventListener("click", function () { C.copiar(fichaTxt); });
})();
