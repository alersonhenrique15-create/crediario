/* =====================================================================
   SELETOR DE APARELHO - marca, modelo e gigas em tres toques.
   Usado na ficha do cliente e na do balcao, para o aparelho que ele
   quer e para o usado que ele da na entrada.
   ===================================================================== */
(function (global) {
"use strict";

function cria(tag, cls, txt) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt != null) e.textContent = txt;
  return e;
}

/* alvo: elemento onde desenhar
   op: { aoMudar: fn, comPreco: bool, rotulo: texto } */
function montar(alvo, op) {
  op = op || {};
  var CAT = global.APARELHOS || {};
  var MARCAS = (global.APARELHOS_MARCAS || Object.keys(CAT));
  var sel = { marca: null, modelo: null, gb: null, livre: "", preco: null };

  alvo.innerHTML = "";
  alvo.className = "apar";

  /* ---- marcas ---- */
  var lMarca = cria("div", "apar-l"); lMarca.appendChild(cria("span", null, op.rotulo || "Marca"));
  var cMarca = cria("div", "apar-chips");
  alvo.appendChild(lMarca); alvo.appendChild(cMarca);

  /* ---- modelos ---- */
  var lModelo = cria("div", "apar-l"); lModelo.appendChild(cria("span", null, "Modelo"));
  var cModelo = cria("div", "apar-chips apar-rolar");
  var livre = cria("input"); livre.type = "text"; livre.placeholder = "Escreva o modelo";
  livre.className = "apar-livre";
  lModelo.hidden = cModelo.hidden = livre.hidden = true;
  alvo.appendChild(lModelo); alvo.appendChild(cModelo); alvo.appendChild(livre);

  /* ---- gigas ---- */
  var lGb = cria("div", "apar-l"); lGb.appendChild(cria("span", null, "Memória"));
  var cGb = cria("div", "apar-chips");
  lGb.hidden = cGb.hidden = true;
  alvo.appendChild(lGb); alvo.appendChild(cGb);

  var aviso = cria("p", "apar-preco"); aviso.hidden = true;
  alvo.appendChild(aviso);

  function mudou() {
    var m = sel.marca && CAT[sel.marca]
      ? CAT[sel.marca].filter(function (x) { return x.n === sel.modelo; })[0] : null;
    sel.preco = (m && m.p) || null;
    if (op.comPreco && sel.preco && sel.gb) {
      aviso.hidden = false;
      aviso.textContent = "Na loja sai por mais ou menos R$ " +
        sel.preco.toLocaleString("pt-BR") + " — o vendedor confirma na hora.";
    } else { aviso.hidden = true; }
    if (op.aoMudar) op.aoMudar(ler());
  }

  function chip(texto, ativo) {
    var b = cria("button", "apar-chip", texto);
    b.type = "button";
    b.setAttribute("aria-pressed", ativo ? "true" : "false");
    return b;
  }
  function marcarUnico(caixa, botao) {
    Array.prototype.forEach.call(caixa.children, function (c) {
      c.setAttribute("aria-pressed", c === botao ? "true" : "false");
    });
  }

  function desenhaGb(lista) {
    cGb.innerHTML = "";
    (lista || []).forEach(function (g) {
      var b = chip(g.replace("GB", " GB").replace("TB", " TB"), false);
      b.addEventListener("click", function () {
        sel.gb = g; marcarUnico(cGb, b); mudou();
      });
      cGb.appendChild(b);
    });
    lGb.hidden = cGb.hidden = !(lista && lista.length);
    sel.gb = null;
  }

  function desenhaModelos(marca) {
    cModelo.innerHTML = ""; sel.modelo = null; sel.livre = "";
    livre.value = "";
    var lista = CAT[marca] || [];
    lista.forEach(function (m) {
      var b = chip(m.n.replace(/^iPhone /, "").replace(/^Samsung Galaxy /, ""), false);
      b.title = m.n;
      b.addEventListener("click", function () {
        sel.modelo = m.n; marcarUnico(cModelo, b);
        livre.hidden = true;
        desenhaGb(m.gb); mudou();
      });
      cModelo.appendChild(b);
    });
    var outro = chip("Outro modelo", false);
    outro.addEventListener("click", function () {
      sel.modelo = null; marcarUnico(cModelo, outro);
      livre.hidden = false; livre.focus();
      desenhaGb(["64GB", "128GB", "256GB", "512GB"]); mudou();
    });
    cModelo.appendChild(outro);
    lModelo.hidden = cModelo.hidden = false;
    livre.hidden = true;
    lGb.hidden = cGb.hidden = true;
  }

  MARCAS.forEach(function (mk) {
    var b = chip(mk, false);
    b.addEventListener("click", function () {
      sel.marca = mk; marcarUnico(cMarca, b);
      if (CAT[mk] && CAT[mk].length) { desenhaModelos(mk); }
      else {
        cModelo.innerHTML = ""; lModelo.hidden = false; cModelo.hidden = true;
        livre.hidden = false; livre.value = ""; livre.focus();
        desenhaGb(["64GB", "128GB", "256GB", "512GB"]);
      }
      mudou();
    });
    cMarca.appendChild(b);
  });
  livre.addEventListener("input", function () { sel.livre = this.value.trim(); mudou(); });

  function ler() {
    var nome = sel.modelo || sel.livre;
    if (!nome && !sel.marca) return { texto: "", preco: null, completo: false };
    var partes = [];
    if (sel.marca && sel.marca !== "Outra marca" && nome && nome.toLowerCase().indexOf(sel.marca.toLowerCase()) < 0) {
      partes.push(sel.marca);
    } else if (sel.marca === "Outra marca" && !nome) { partes.push("Outra marca"); }
    if (nome) partes.push(nome);
    if (sel.gb) partes.push(sel.gb);
    return {
      texto: partes.join(" ").trim(), marca: sel.marca, modelo: nome, gb: sel.gb,
      preco: sel.preco, completo: !!(nome && sel.gb)
    };
  }
  function limpar() {
    sel = { marca: null, modelo: null, gb: null, livre: "", preco: null };
    marcarUnico(cMarca, null);
    lModelo.hidden = cModelo.hidden = livre.hidden = true;
    lGb.hidden = cGb.hidden = true; aviso.hidden = true;
  }
  return { ler: ler, limpar: limpar };
}

global.APARELHO = { montar: montar };
})(window);
