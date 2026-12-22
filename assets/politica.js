/* =====================================================================
   POLITICA DE CREDITO - TECNO CELL
   O cerebro da analise: transforma a ficha em score, limite, entrada
   minima e uma decisao recomendada. Usado pela vendedora (no balcao)
   e pelo painel (na aprovacao). Mudou a regra aqui? Mudou nos dois.
   ===================================================================== */
(function (raiz) {
"use strict";

/* ---------------------------------------------------------------------
   PARAMETROS - tudo que o dono pode ajustar sem mexer na conta
   --------------------------------------------------------------------- */
var PADRAO = {
  versao: "1.0",

  /* quanto da renda pode ir para a prestacao (somando o que ja paga) */
  teto_renda_pct: 30,
  teto_renda_conforto_pct: 20,

  /* primeira compra: o freio mais importante do crediario de celular */
  primeira_compra_teto: 2500,     // R$ maximo na 1a compra, seja qual for a faixa
  multiplo_renda_novo: 1.0,       // e no maximo 1x a renda mensal
  multiplo_renda_2a: 1.5,         // quitou a 1a: sobe
  multiplo_renda_3a: 2.0,         // cliente de casa
  teto_absoluto: 8000,

  prazo_max: 12,
  juros_mes: 0,                   // 0 = so divide; senao Tabela Price

  /* faixas de risco: nota minima, entrada minima, prazo e corte do limite */
  faixas: [
    { letra: "A", min: 800, entrada_pct: 0,  prazo: 12, fator: 1.00, rotulo: "Risco muito baixo" },
    { letra: "B", min: 650, entrada_pct: 10, prazo: 12, fator: 0.90, rotulo: "Risco baixo" },
    { letra: "C", min: 500, entrada_pct: 20, prazo: 10, fator: 0.75, rotulo: "Risco médio" },
    { letra: "D", min: 350, entrada_pct: 40, prazo: 6,  fator: 0.45, rotulo: "Risco alto" },
    { letra: "E", min: 0,   entrada_pct: 60, prazo: 4,  fator: 0.20, rotulo: "Risco muito alto" }
  ],

  /* o que reprova na hora, por melhor que seja o resto */
  bloqueia_restricao_grave: true,
  bloqueia_sem_documento: true,
  bloqueia_acima_do_teto: true,

  /* aprovacao automatica: comece desligada e so ligue quando confiar */
  automatico_a: false,
  automatico_b: false
};

/* ---------------------------------------------------------------------
   TABELAS DE PONTOS  (total possivel 1000)
   --------------------------------------------------------------------- */
var PESOS = {
  bureau: 320,          // o que o mercado sabe do CPF
  capacidade: 250,      // cabe no bolso?
  estabilidade: 180,    // a renda para de pe?
  relacionamento: 130,  // como ele ja pagou AQUI
  verificacao: 70,      // e ele mesmo?
  entrada: 50           // quanto do proprio bolso ele poe
};

function pontosBureau(d) {
  // sem consulta: nota neutra-baixa, porque falta informacao (nao e culpa do cliente)
  if (!d.bureau_consultado) return { p: 110, txt: "SPC/Serasa ainda não consultado (nota neutra)" };
  if (d.bureau_restricao === "grave") return { p: 0, txt: "Negativado no SPC/Serasa" };
  var s = d.bureau_score;
  var p, txt;
  if (s == null || s === "") {
    p = 170; txt = "Consultado, sem restrição (score não informado)";
  } else {
    s = Number(s);
    if (s >= 800)      { p = 320; txt = "Score " + s + " - excelente"; }
    else if (s >= 700) { p = 290; txt = "Score " + s + " - muito bom"; }
    else if (s >= 600) { p = 240; txt = "Score " + s + " - bom"; }
    else if (s >= 500) { p = 180; txt = "Score " + s + " - regular"; }
    else if (s >= 400) { p = 110; txt = "Score " + s + " - fraco"; }
    else if (s >= 300) { p = 60;  txt = "Score " + s + " - baixo"; }
    else               { p = 20;  txt = "Score " + s + " - muito baixo"; }
  }
  if (d.bureau_restricao === "leve") { p = Math.round(p * 0.55); txt += " + restrição pequena"; }
  return { p: p, txt: txt };
}

function pontosCapacidade(comprometimento, cfg) {
  if (comprometimento == null) return { p: 0, txt: "Renda não informada" };
  var c = comprometimento;
  var p;
  if (c <= 10) p = 250;
  else if (c <= 15) p = 225;
  else if (c <= cfg.teto_renda_conforto_pct) p = 195;
  else if (c <= 25) p = 140;
  else if (c <= cfg.teto_renda_pct) p = 85;
  else p = 0;
  return { p: p, txt: "A prestação fica em " + c.toFixed(1).replace(".", ",") + "% da renda" };
}

var RENDA_PONTOS = {
  "servidor": 85, "aposentado": 80, "clt": 75, "pensionista": 70,
  "mei": 45, "autonomo": 40, "informal": 18, "outro": 30
};
var TEMPO_PONTOS = { ">2a": 55, "1-2a": 42, "6-12m": 24, "<6m": 8 };
var MORADIA_PONTOS = { "propria": 40, ">3a": 36, "1-3a": 24, "<1a": 8 };

function pontosEstabilidade(d) {
  var r = RENDA_PONTOS[d.tipo_renda] != null ? RENDA_PONTOS[d.tipo_renda] : 30;
  var t = TEMPO_PONTOS[d.tempo_emprego] != null ? TEMPO_PONTOS[d.tempo_emprego] : 8;
  var m = MORADIA_PONTOS[d.moradia] != null ? MORADIA_PONTOS[d.moradia] : 8;
  var detalhe = [];
  detalhe.push(({ servidor: "Servidor público", aposentado: "Aposentado/pensionista", clt: "Carteira assinada",
                  pensionista: "Pensionista", mei: "MEI", autonomo: "Autonomo", informal: "Renda informal"
                })[d.tipo_renda] || "Renda não classificada");
  detalhe.push(({ ">2a": "mais de 2 anos no trabalho", "1-2a": "1 a 2 anos no trabalho",
                  "6-12m": "6 a 12 meses no trabalho", "<6m": "menos de 6 meses no trabalho"
                })[d.tempo_emprego] || "tempo de trabalho não informado");
  detalhe.push(({ propria: "casa própria", ">3a": "mais de 3 anos no endereço",
                  "1-3a": "1 a 3 anos no endereço", "<1a": "menos de 1 ano no endereço"
                })[d.moradia] || "tempo de endereço não informado");
  return { p: r + t + m, txt: detalhe.join(", ") };
}

function pontosRelacionamento(d) {
  var h = d.historico_loja;
  if (h === "bom_2") return { p: 130, txt: "Já pagou 2 ou mais crediários aqui, em dia" };
  if (h === "bom_1") return { p: 100, txt: "Já pagou 1 crediário aqui, em dia" };
  if (h === "leve")  return { p: 40,  txt: "Já comprou aqui, com atraso pequeno" };
  if (h === "cartao")return { p: 55,  txt: "Já comprou aqui à vista ou no cartão" };
  if (h === "ruim")  return { p: 0,   txt: "Já atrasou feio no seu crediário" };
  if (h === "indicado") return { p: 35, txt: "Indicado por cliente da casa" };
  return { p: 0, txt: "Cliente novo, sem histórico aqui" };
}

function pontosVerificacao(d) {
  var p = 0, itens = [];
  if (d.doc_conferido)        { p += 25; itens.push("documento com foto conferido"); }
  if (d.selfie_ok)            { p += 10; itens.push("selfie com o documento"); }
  if (d.comprovante_renda && d.comprovante_renda !== "nenhum") {
    p += (d.comprovante_renda === "holerite" || d.comprovante_renda === "extrato") ? 20 : 10;
    itens.push("renda comprovada (" + d.comprovante_renda + ")");
  }
  if (d.comprovante_residencia) { p += 8; itens.push("comprovante de endereço"); }
  var refs = Number(d.referencias_ok || 0);
  if (refs >= 2) { p += 7; itens.push("2 referências confirmadas"); }
  else if (refs === 1) { p += 4; itens.push("1 referência confirmada"); }
  return { p: Math.min(p, PESOS.verificacao), txt: itens.length ? itens.join(", ") : "nada conferido ainda" };
}

function pontosEntrada(pctEntrada) {
  if (pctEntrada >= 40) return { p: 50, txt: "Entrada de " + Math.round(pctEntrada) + "% - excelente garantia" };
  if (pctEntrada >= 30) return { p: 42, txt: "Entrada de " + Math.round(pctEntrada) + "%" };
  if (pctEntrada >= 20) return { p: 32, txt: "Entrada de " + Math.round(pctEntrada) + "%" };
  if (pctEntrada >= 10) return { p: 18, txt: "Entrada de " + Math.round(pctEntrada) + "%" };
  if (pctEntrada > 0)   return { p: 8,  txt: "Entrada pequena" };
  return { p: 0, txt: "Sem entrada" };
}

/* ---------------------------------------------------------------------
   CONTAS DE APOIO
   --------------------------------------------------------------------- */
function parcelaPrice(valor, n, jurosMes) {
  if (n <= 0) return 0;
  if (!jurosMes) return valor / n;
  var r = jurosMes / 100;
  return valor * r / (1 - Math.pow(1 + r, -n));
}
function valorQueCabe(parcela, n, jurosMes) {
  if (n <= 0) return 0;
  if (!jurosMes) return parcela * n;
  var r = jurosMes / 100;
  return parcela * (1 - Math.pow(1 + r, -n)) / r;
}
function arredondaBaixo(v, passo) { return Math.floor(v / passo) * passo; }

function faixaDe(score, cfg) {
  for (var i = 0; i < cfg.faixas.length; i++) if (score >= cfg.faixas[i].min) return cfg.faixas[i];
  return cfg.faixas[cfg.faixas.length - 1];
}

/* ---------------------------------------------------------------------
   AVALIACAO
   --------------------------------------------------------------------- */
function avaliar(d, cfg) {
  cfg = Object.assign({}, PADRAO, cfg || {});
  d = d || {};

  var renda = Number(d.renda) || 0;
  var outras = Number(d.outras_parcelas) || 0;
  var valor = Number(d.valor) || 0;
  var entradaDinheiro = Math.max(0, Number(d.entrada) || 0);
  var entradaAparelho = Math.max(0, Number(d.aparelho_entrada_valor) || 0);
  var entrada = entradaDinheiro + entradaAparelho;
  if (valor > 0) entrada = Math.min(entrada, valor);
  var prazo = Math.max(1, Math.min(Number(d.parcelas) || 12, cfg.prazo_max));
  var financiado = Math.max(0, valor - entrada);
  var pctEntrada = valor > 0 ? entrada / valor * 100 : 0;

  var parcelaQuer = Math.max(0, Number(d.parcela_desejada) || 0);
  /* sem aparelho escolhido, a conta roda em cima da parcela que ele diz que cabe */
  var semCompra = valor <= 0;
  var tetoParcelaRenda = Math.max(0, renda * cfg.teto_renda_pct / 100 - outras);
  /* o que ele gostaria de pagar nao reprova ninguem: a conta usa o que cabe de verdade */
  var parcela = semCompra ? Math.min(parcelaQuer || tetoParcelaRenda, tetoParcelaRenda)
                          : parcelaPrice(financiado, prazo, cfg.juros_mes);
  var comprometimento = renda > 0 ? (parcela + outras) / renda * 100 : null;

  /* ---- pontuacao ---- */
  var b = pontosBureau(d), c = pontosCapacidade(comprometimento, cfg),
      e = pontosEstabilidade(d), r = pontosRelacionamento(d),
      v = pontosVerificacao(d),
      en = (valor <= 0) ? { p: 18, txt: "Entrada ainda não definida (nota neutra)" }
                        : pontosEntrada(pctEntrada);
  if (entradaAparelho > 0) {
    en.txt += entradaDinheiro > 0
      ? " (dinheiro + aparelho usado avaliado)"
      : " (aparelho usado avaliado)";
  }

  var score = Math.max(0, Math.min(1000, b.p + c.p + e.p + r.p + v.p + en.p));
  var blocos = [
    { nome: "SPC / Serasa",      pontos: b.p,  max: PESOS.bureau,         detalhe: b.txt },
    { nome: "Cabe no bolso",     pontos: c.p,  max: PESOS.capacidade,     detalhe: c.txt },
    { nome: "Estabilidade",      pontos: e.p,  max: PESOS.estabilidade,   detalhe: e.txt },
    { nome: "Histórico na loja", pontos: r.p,  max: PESOS.relacionamento, detalhe: r.txt },
    { nome: "Conferência",       pontos: v.p,  max: PESOS.verificacao,    detalhe: v.txt },
    { nome: "Entrada",           pontos: en.p, max: PESOS.entrada,        detalhe: en.txt }
  ];

  /* ---- limite que a politica libera para ESTE cliente ---- */
  var multiplo = r.p >= 130 ? cfg.multiplo_renda_3a
               : r.p >= 100 ? cfg.multiplo_renda_2a
               : cfg.multiplo_renda_novo;
  var novo = r.p < 100;
  var faixa = faixaDe(score, cfg);

  var parcelaMax = Math.max(0, renda * cfg.teto_renda_pct / 100 - outras);
  var prazoMax = Math.min(faixa.prazo, cfg.prazo_max);
  var porRenda = valorQueCabe(parcelaMax, prazoMax, cfg.juros_mes);
  var porPerfil = renda * multiplo * faixa.fator;
  var travas = [
    { v: porRenda,  txt: "o quanto cabe na renda (parcela de até " +
                          Math.floor(parcelaMax) + " reais em " + prazoMax + "x)" },
    { v: porPerfil, txt: "o perfil de risco (faixa " + faixa.letra + ")" },
    { v: cfg.teto_absoluto, txt: "o teto da loja" }
  ];
  if (novo) travas.push({ v: cfg.primeira_compra_teto, txt: "o teto da primeira compra" });
  var trava = travas.reduce(function (a, b) { return b.v < a.v ? b : a; });
  var limite = arredondaBaixo(Math.max(0, trava.v), 50);
  var quemMandou = trava.txt;

  /* ---- entrada minima exigida pela faixa + o que falta para caber no limite ---- */
  var entradaFaixa = valor * faixa.entrada_pct / 100;
  var entradaParaCaber = Math.max(0, valor - limite);
  var entradaMinima = Math.ceil(Math.max(entradaFaixa, entradaParaCaber) / 10) * 10;

  /* ---- portoes: o que reprova na hora ---- */
  var bloqueios = [], alertas = [], recomendacoes = [];

  if (cfg.bloqueia_restricao_grave && d.bureau_restricao === "grave") {
    bloqueios.push("CPF negativado no SPC/Serasa.");
  }
  if (d.historico_loja === "ruim") {
    bloqueios.push("Já atrasou feio no seu crediário e não resolveu.");
  }
  if (cfg.bloqueia_sem_documento && d.doc_conferido === false) {
    bloqueios.push("Documento com foto não foi conferido pessoalmente.");
  }
  var faltaConferir = d.doc_conferido === undefined || d.titular_ok === undefined;
  if (faltaConferir) alertas.push("Falta fazer a conferência: documento, titular e SPC.");
  if (d.cpf_irregular) {
    bloqueios.push("CPF irregular na Receita Federal.");
  }
  if (d.terceiro) {
    bloqueios.push("A compra é para outra pessoa (não é o titular do CPF).");
  }
  if (renda <= 0) {
    bloqueios.push("Sem renda informada não dá para analisar.");
  }
  if (cfg.bloqueia_acima_do_teto && comprometimento !== null && comprometimento > cfg.teto_renda_pct) {
    bloqueios.push("A prestação come " + comprometimento.toFixed(0) + "% da renda (seu teto é " +
                   cfg.teto_renda_pct + "%).");
  }

  if (!d.bureau_consultado) alertas.push("Consulte o CPF no SPC/Serasa antes de decidir.");
  if (d.aparelho_entrada && entradaAparelho <= 0) {
    alertas.push("Cliente quer dar um aparelho na entrada (" + d.aparelho_entrada +
                 "): avalie e lance o valor para entrar na conta.");
  }
  if (entradaAparelho > 0 && entradaAparelho > valor * 0.6) {
    alertas.push("O aparelho usado cobre mais de 60% da compra: confira se a avaliação está pelo " +
                 "preço que você realmente revende.");
  }
  if (d.bureau_restricao === "leve") alertas.push("Tem restrição pequena: peça o comprovante de quitação.");
  if (novo && !semCompra && valor > cfg.primeira_compra_teto) {
    alertas.push("Cliente novo levando aparelho caro: é o perfil que mais dá prejuízo.");
  }
  if (!d.comprovante_renda || d.comprovante_renda === "nenhum") {
    alertas.push("Renda apenas declarada, sem comprovante.");
  }
  if (pctEntrada === 0 && novo && !semCompra) alertas.push("Cliente novo sem entrada: risco alto de perda total.");
  if (d.tipo_renda === "informal" && (!d.comprovante_renda || d.comprovante_renda === "nenhum")) {
    alertas.push("Renda informal sem extrato: não dá para medir a capacidade real.");
  }

  /* ---- decisao ---- */
  var decisao, rotulo, cor;
  if (bloqueios.length) {
    decisao = "recusar"; rotulo = "Recusar"; cor = "bad";
  } else if (faltaConferir) {
    decisao = "conferir"; rotulo = "Falta conferir"; cor = "idle";
  } else if (semCompra) {
    if (faixa.letra === "A" || faixa.letra === "B") { decisao = "aprovar"; rotulo = "Pré-aprovar"; cor = "ok"; }
    else if (faixa.letra === "C") { decisao = "mesa"; rotulo = "Decisão do Alerson"; cor = "warn"; }
    else { decisao = "mesa"; rotulo = "Só com condição forte"; cor = "bad"; }
  } else if (financiado > limite + 0.5) {
    decisao = "condicao"; rotulo = "Aprovar com condição"; cor = "warn";
  } else if (entrada + 0.5 < entradaFaixa) {
    decisao = "condicao"; rotulo = "Aprovar com condição"; cor = "warn";
  } else if (faixa.letra === "A" || faixa.letra === "B") {
    decisao = "aprovar"; rotulo = "Pode aprovar"; cor = "ok";
  } else if (faixa.letra === "C") {
    decisao = "mesa"; rotulo = "Decisão do Alerson"; cor = "warn";
  } else {
    decisao = "mesa"; rotulo = "Só com condição forte"; cor = "bad";
  }

  /* ---- o que ele leva com a parcela que disse que cabe no bolso ---- */
  var poder = null;
  if (parcelaQuer > 0) {
    var usavel = Math.min(parcelaQuer, parcelaMax);
    poder = {
      quer: parcelaQuer,
      cabe_no_teto: parcelaQuer <= parcelaMax + 0.5,
      leva_ate: arredondaBaixo(
        Math.min(valorQueCabe(usavel, prazoMax, cfg.juros_mes), limite) + entrada, 50),
      prazo: prazoMax
    };
    if (!poder.cabe_no_teto) {
      alertas.push("Ele diz que cabe " + Math.round(parcelaQuer) + " reais por mês, mas pela renda o teto " +
                   "dele é " + Math.floor(parcelaMax) + ". Vale conferir se sobra isso mesmo.");
    } else if (!semCompra && parcela > parcelaQuer + 0.5) {
      alertas.push("O aparelho escolhido fica em " + Math.round(parcela) + " por mês, acima dos " +
                   Math.round(parcelaQuer) + " que ele disse que cabe.");
    }
  }

  /* ---- contraproposta: o que da para fechar AGORA ---- */
  var contraproposta = null;
  if ((decisao === "condicao" || decisao === "mesa") && limite > 0 && financiado > limite + 0.5) {
    var entradaC = Math.ceil(Math.max(entradaFaixa, Math.max(0, valor - limite)) / 10) * 10;
    var financiadoC = Math.max(0, valor - entradaC);
    var prazoC = Math.min(prazoMax, Math.max(1, prazo));
    var parcelaC = parcelaPrice(financiadoC, prazoC, cfg.juros_mes);
    var cabe = parcelaMax > 0 && parcelaC <= parcelaMax + 0.5;
    contraproposta = {
      tipo: "entrada", entrada: entradaC, prazo: prazoC, parcela: parcelaC,
      valor: valor, cabe: cabe,
      alternativa_valor: limite,
      alternativa_parcela: parcelaPrice(limite, prazoC, cfg.juros_mes)
    };
    if (!cabe) {
      var prazoE = prazoMax;
      contraproposta.prazo = prazoE;
      contraproposta.parcela = parcelaPrice(financiadoC, prazoE, cfg.juros_mes);
      contraproposta.cabe = contraproposta.parcela <= parcelaMax + 0.5;
    }
  }

  if (decisao !== "recusar") {
    if (novo) recomendacoes.push("Primeira compra: o limite sobe sozinho quando ele quitar.");
    if (faixa.letra === "C" || faixa.letra === "D") {
      recomendacoes.push("Peça entrada de pelo menos " + faixa.entrada_pct + "% e prazo de até " + faixa.prazo + "x.");
    }
    if (comprometimento !== null && comprometimento > cfg.teto_renda_conforto_pct &&
        comprometimento <= cfg.teto_renda_pct) {
      recomendacoes.push("Está apertado no bolso dele: uma entrada maior reduz o risco de atraso.");
    }
  }

  return {
    versao: cfg.versao,
    score: Math.round(score),
    faixa: faixa.letra,
    faixa_rotulo: faixa.rotulo,
    decisao: decisao, rotulo: rotulo, cor: cor, falta_conferir: faltaConferir,
    blocos: blocos,
    bloqueios: bloqueios, alertas: alertas, recomendacoes: recomendacoes,
    limite: limite, limite_motivo: quemMandou,
    parcela_max: parcelaMax, prazo_max: prazoMax,
    entrada_minima: entradaMinima, entrada_pct_faixa: faixa.entrada_pct,
    parcela: parcela, comprometimento: comprometimento === null ? null : Math.round(comprometimento * 10) / 10,
    financiado: financiado, cliente_novo: novo, sem_compra: semCompra,
    entrada_total: entrada, entrada_dinheiro: entradaDinheiro, entrada_aparelho: entradaAparelho,
    poder_compra: poder,
    contraproposta: contraproposta
  };
}


/* ---------------------------------------------------------------------
   LISTAS PARA AS TELAS (mesma linguagem na ficha, no balcao e no painel)
   --------------------------------------------------------------------- */
var OPCOES = {
  tipo_renda: [
    ["clt", "Carteira assinada (CLT)"], ["servidor", "Servidor público"],
    ["aposentado", "Aposentado ou pensionista"], ["mei", "MEI / tem CNPJ"],
    ["autonomo", "Autônomo com comprovação"], ["informal", "Renda informal / bico"],
    ["outro", "Outro"]
  ],
  tempo_emprego: [
    ["<6m", "Menos de 6 meses"], ["6-12m", "De 6 meses a 1 ano"],
    ["1-2a", "De 1 a 2 anos"], [">2a", "Mais de 2 anos"]
  ],
  moradia: [
    ["propria", "Casa própria"], [">3a", "Alugada há mais de 3 anos"],
    ["1-3a", "Alugada há 1 a 3 anos"], ["<1a", "Mudou há menos de 1 ano"]
  ],
  comprovante_renda: [
    ["holerite", "Holerite / contracheque"], ["extrato", "Extrato bancário (3 meses)"],
    ["decore", "Decore ou declaração"], ["nenhum", "Não trouxe"]
  ],
  historico_loja: [
    ["novo", "Nunca comprou aqui"], ["indicado", "Novo, indicado por cliente"],
    ["cartao", "Já comprou à vista ou no cartão"], ["bom_1", "Já pagou 1 crediário em dia"],
    ["bom_2", "Já pagou 2 ou mais em dia"], ["leve", "Já comprou, atrasou pouco"],
    ["ruim", "Já atrasou feio"]
  ],
  bureau_restricao: [
    ["nenhuma", "Nome limpo"], ["leve", "Restrição pequena / já paga"], ["grave", "Negativado"]
  ]
};
function rotulo(lista, valor) {
  var l = OPCOES[lista] || [];
  for (var i = 0; i < l.length; i++) if (l[i][0] === valor) return l[i][1];
  return valor || "";
}

raiz.OPCOES = OPCOES;
raiz.rotulo = rotulo;
raiz.PADRAO = PADRAO;
raiz.PESOS = PESOS;
raiz.avaliar = avaliar;
raiz.parcelaPrice = parcelaPrice;
raiz.valorQueCabe = valorQueCabe;

})(typeof module !== "undefined" && module.exports ? module.exports : (window.POLITICA = {}));
