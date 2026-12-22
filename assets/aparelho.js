/* =====================================================================
   ESCOLHA DO APARELHO - marca em botoes, modelo num campo so.
   ===================================================================== */
(function (global) {
"use strict";

function cria(tag, cls, txt) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt != null) e.textContent = txt;
  return e;
}

function montar(alvo, op) {
  op = op || {};
  var CAT = global.APARELHOS || {};
  var MARCAS = global.APARELHOS_MARCAS || Object.keys(CAT);
  var GB = global.APARELHOS_GB || ["64GB", "128GB", "256GB", "512GB"];
  var sel = { marca: null, modelo: "", gb: null };

  alvo.innerHTML = "";
  alvo.className = "apar";

  /* marca */
  var lMarca = cria("div", "apar-l", op.rotulo || "Marca");
  var cMarca = cria("div", "apar-chips");
  alvo.appendChild(lMarca); alvo.appendChild(cMarca);

  /* modelo: um campo so */
  var lModelo = cria("div", "apar-l", "Modelo");
  var selModelo = cria("select"); selModelo.className = "apar-select";
  var livre = cria("input"); livre.type = "text"; livre.className = "apar-livre";
  livre.placeholder = "Escreva o modelo";
  lModelo.hidden = selModelo.hidden = livre.hidden = true;
  alvo.appendChild(lModelo); alvo.appendChild(selModelo); alvo.appendChild(livre);

  /* memoria */
  var lGb = cria("div", "apar-l", "Memória");
  var cGb = cria("div", "apar-chips");
  lGb.hidden = cGb.hidden = true;
  alvo.appendChild(lGb); alvo.appendChild(cGb);

  GB.forEach(function (g) {
    var b = cria("button", "apar-chip", g.replace("GB", " GB").replace("TB", " TB"));
    b.type = "button"; b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", function () {
      sel.gb = (sel.gb === g) ? null : g;
      Array.prototype.forEach.call(cGb.children, function (c) {
        c.setAttribute("aria-pressed", (c === b && sel.gb) ? "true" : "false");
      });
      mudou();
    });
    cGb.appendChild(b);
  });

  function mudou() { if (op.aoMudar) op.aoMudar(ler()); }

  function enche(marca) {
    var lista = CAT[marca] || [];
    selModelo.innerHTML = "";
    var vazio = cria("option", null, lista.length ? "Escolha o modelo" : "Escreva abaixo");
    vazio.value = ""; selModelo.appendChild(vazio);
    lista.forEach(function (m) {
      var o = cria("option", null, m); o.value = m; selModelo.appendChild(o);
    });
    if (lista.length) { var o = cria("option", null, "Outro modelo"); o.value = "__outro"; selModelo.appendChild(o); }
    sel.modelo = ""; livre.value = "";
    lModelo.hidden = false;
    selModelo.hidden = !lista.length;
    livre.hidden = !!lista.length;
    lGb.hidden = cGb.hidden = false;
  }

  MARCAS.forEach(function (mk) {
    var b = cria("button", "apar-chip", mk);
    b.type = "button"; b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", function () {
      sel.marca = mk;
      Array.prototype.forEach.call(cMarca.children, function (c) {
        c.setAttribute("aria-pressed", c === b ? "true" : "false");
      });
      enche(mk); mudou();
    });
    cMarca.appendChild(b);
  });

  selModelo.addEventListener("change", function () {
    if (this.value === "__outro") { sel.modelo = ""; livre.hidden = false; livre.value = ""; livre.focus(); }
    else { sel.modelo = this.value; livre.hidden = true; }
    mudou();
  });
  livre.addEventListener("input", function () { sel.modelo = this.value.trim(); mudou(); });

  function ler() {
    var nome = sel.modelo;
    if (!nome && !sel.marca) return { texto: "", completo: false };
    var partes = [];
    if (sel.marca && nome && nome.toLowerCase().indexOf(sel.marca.toLowerCase()) < 0 &&
        sel.marca !== "Outra marca") partes.push(sel.marca);
    if (!nome && sel.marca) partes.push(sel.marca);
    if (nome) partes.push(nome);
    if (sel.gb) partes.push(sel.gb);
    return { texto: partes.join(" ").trim(), marca: sel.marca, modelo: nome, gb: sel.gb,
             completo: !!nome };
  }
  function limpar() {
    sel = { marca: null, modelo: "", gb: null };
    Array.prototype.forEach.call(cMarca.children, function (c) { c.setAttribute("aria-pressed", "false"); });
    Array.prototype.forEach.call(cGb.children, function (c) { c.setAttribute("aria-pressed", "false"); });
    lModelo.hidden = selModelo.hidden = livre.hidden = true;
    lGb.hidden = cGb.hidden = true;
  }
  return { ler: ler, limpar: limpar };
}

global.APARELHO = { montar: montar };
})(window);
