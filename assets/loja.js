/* =====================================================================
   LOJA - de onde vem e para onde vai o dado (nuvem Supabase ou local)
   Usado pelo painel e pela tela da vendedora.
   ===================================================================== */
(function (global) {
"use strict";
var C = global.CRED, CFG = C.CFG;
var DOMINIO = CFG.dominioLogin || "tecnocell.app";
var EQUIPE = CFG.equipe || [{ usuario: "alerson", nome: "Alerson" }];

function numero(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
function normalizar(f) {
  if (!f) return f;
  ["renda", "outras_parcelas", "valor", "entrada", "parcela_calc", "comprometimento"]
    .forEach(function (k) { f[k] = numero(f[k]); });
  f.parcelas = parseInt(f.parcelas, 10) || 12;
  f.score = f.score == null ? null : (parseInt(f.score, 10) || 0);
  if (!f.conferencia || typeof f.conferencia !== "object") f.conferencia = {};
  return f;
}

var sb = null;
function cliente() {
  if (sb) return sb;
  if (!C.Nuvem.ativa || !window.supabase || !window.supabase.createClient) return null;
  sb = window.supabase.createClient(C.Nuvem.url, C.Nuvem.chave, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: "crediario-login" }
  });
  return sb;
}
function erroSupabase(e) {
  var m = (e && (e.message || e.error_description)) || "";
  if (/Invalid login credentials/i.test(m)) return "Usuário ou senha errados.";
  if (/Email not confirmed/i.test(m)) return "Esse acesso ainda não foi confirmado no Supabase.";
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return "Sem internet agora.";
  return m || "Não consegui falar com o servidor.";
}

var NUVEM = {
  tipo: "nuvem",
  entrar: function (usuario, senha) {
    var s = cliente();
    if (!s) return Promise.reject(new Error("Biblioteca do Supabase não carregou. Confira a internet."));
    return s.auth.signInWithPassword({ email: usuario + "@" + DOMINIO, password: senha })
      .then(function (r) { if (r.error) throw r.error; return NUVEM.perfil(); });
  },
  perfil: function () {
    var s = cliente(); if (!s) return Promise.resolve(null);
    return s.auth.getUser().then(function (u) {
      if (!u || !u.data || !u.data.user) return null;
      return s.from("perfis").select("*").eq("id", u.data.user.id).maybeSingle()
        .then(function (r) {
          if (r.error) throw r.error;
          if (!r.data) throw new Error("Seu login existe, mas ainda não foi liberado no banco. " +
            "Rode as 3 últimas linhas do arquivo banco.sql.");
          return r.data;
        });
    });
  },
  sair: function () { var s = cliente(); return s ? s.auth.signOut() : Promise.resolve(); },
  fichas: function (limite) {
    var s = cliente();
    return s.from("fichas").select("*").order("criado_em", { ascending: false })
      .limit(limite || 300)
      .then(function (r) { if (r.error) throw r.error; return (r.data || []).map(normalizar); });
  },
  salvar: function (id, patch) {
    var s = cliente();
    return s.from("fichas").update(patch).eq("id", id).select().maybeSingle()
      .then(function (r) { if (r.error) throw r.error; return normalizar(r.data); });
  },
  aoVivo: function (cb) {
    var s = cliente(); if (!s) return;
    s.channel("fichas-ao-vivo")
      .on("postgres_changes", { event: "*", schema: "public", table: "fichas" }, function (p) {
        cb(p.eventType, normalizar(p.new || p.old));
      }).subscribe();
  },
  regras: function () {
    var s = cliente();
    return s.from("regras").select("*").eq("id", 1).maybeSingle()
      .then(function (r) { if (r.error) throw r.error; return r.data || {}; });
  },
  salvarRegras: function (v) {
    var s = cliente();
    return s.from("regras").update(v).eq("id", 1).then(function (r) { if (r.error) throw r.error; });
  },
  integracoes: function () {
    var s = cliente();
    return s.from("integracoes").select("*").eq("id", 1).maybeSingle()
      .then(function (r) { if (r.error) throw r.error; return r.data || {}; });
  },
  salvarIntegracoes: function (v) {
    var s = cliente();
    return s.from("integracoes").update(v).eq("id", 1).then(function (r) { if (r.error) throw r.error; });
  },
  enviarFicha: function (dados) {
    var s = cliente();
    return s.rpc("enviar_ficha", { p: dados }).then(function (r) {
      if (r.error) throw r.error; return r.data;
    });
  },
  historicoCpf: function (cpf) {
    var s = cliente();
    return s.rpc("historico_cliente", { p_cpf: cpf }).then(function (r) {
      if (r.error) throw r.error; return r.data || { fichas: 0 };
    });
  },
  envioAutomatico: function () {
    var s = cliente();
    return s.rpc("whatsapp_automatico").then(function (r) { return !r.error && r.data === true; })
      .catch(function () { return false; });
  },
  testarAviso: function () {
    var s = cliente();
    return s.rpc("testar_aviso").then(function (r) {
      if (r.error) throw r.error; return r.data || "Aviso enviado.";
    });
  }
};

/* ---------- modo local: tudo guardado no proprio aparelho ---------- */
var CHAVE = "crediario.local.v1";
function lerLocal() {
  try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch (e) { return {}; }
}
function gravarLocal(d) {
  try { localStorage.setItem(CHAVE, JSON.stringify(d)); } catch (e) { C.toast("Sem espaço para salvar aqui"); }
}
var LOCAL = {
  tipo: "local",
  entrar: function (usuario) {
    var p = EQUIPE.filter(function (x) { return x.usuario === usuario; })[0] || EQUIPE[0];
    var perfil = { id: usuario, nome: p.nome, usuario: usuario, papel: usuario === "alerson" ? "admin" : "vendedor",
                   pode_decidir: usuario === "alerson" };
    var d = lerLocal(); d.perfil = perfil; gravarLocal(d);
    return Promise.resolve(perfil);
  },
  perfil: function () { return Promise.resolve(lerLocal().perfil || null); },
  sair: function () { var d = lerLocal(); delete d.perfil; gravarLocal(d); return Promise.resolve(); },
  fichas: function () {
    var d = lerLocal();
    return Promise.resolve((d.fichas || []).map(normalizar).sort(function (a, b) {
      return (b.criado_em || "").localeCompare(a.criado_em || "");
    }));
  },
  salvar: function (id, patch) {
    var d = lerLocal(), achou = null;
    d.fichas = (d.fichas || []).map(function (f) {
      if (f.id !== id) return f;
      Object.keys(patch).forEach(function (k) { f[k] = patch[k]; });
      if (patch.status && ["aprovado", "contraproposta", "recusado"].indexOf(patch.status) > -1) {
        f.decidido_em = new Date().toISOString();
        f.decidido_por = (d.perfil && d.perfil.nome) || "";
      }
      achou = f; return f;
    });
    gravarLocal(d);
    return Promise.resolve(normalizar(achou));
  },
  aoVivo: function () { },
  enviarFicha: function (dados) {
    var d = lerLocal(); d.fichas = d.fichas || [];
    var hoje = new Date();
    var proto = "TC-" + String(hoje.getMonth() + 1).padStart(2, "0") +
                String(hoje.getDate()).padStart(2, "0") + "-" +
                String(1000 + (d.fichas.length % 9000));
    var f = Object.assign({}, dados, {
      id: "local-" + Date.now(), protocolo: proto, criado_em: hoje.toISOString(),
      status: "novo", visto: false
    });
    d.fichas.unshift(normalizar(f)); gravarLocal(d);
    return Promise.resolve({ protocolo: proto, id: f.id, repetida: false });
  },
  historicoCpf: function (cpf) {
    var fichas = (lerLocal().fichas || []).filter(function (f) { return f.cpf === cpf; });
    return Promise.resolve({
      fichas: fichas.length,
      aprovadas: fichas.filter(function (f) { return f.status === "aprovado"; }).length,
      recusadas: fichas.filter(function (f) { return f.status === "recusado"; }).length,
      ultima: fichas[0] ? fichas[0].criado_em : null,
      nome: fichas[0] ? fichas[0].nome : null
    });
  },
  regras: function () { return Promise.resolve(lerLocal().regras || {}); },
  salvarRegras: function (v) {
    var d = lerLocal(); d.regras = Object.assign({}, d.regras, v); gravarLocal(d); return Promise.resolve();
  },
  integracoes: function () { return Promise.resolve(lerLocal().integracoes || {}); },
  salvarIntegracoes: function (v) {
    var d = lerLocal(); d.integracoes = Object.assign({}, d.integracoes, v); gravarLocal(d); return Promise.resolve();
  },
  envioAutomatico: function () { return Promise.resolve(false); },
  testarAviso: function () { return Promise.reject(new Error("No modo local não há envio automático.")); },
  exemplo: function () {
    var d = lerLocal(); d.fichas = d.fichas || [];
    var nomes = ["Maria Aparecida da Silva", "José Carlos Pereira", "Luciana Souza Lima"];
    var prods = ["iPhone 15 128GB", "Galaxy A55 256GB", "iPhone 13 128GB"];
    var i = d.fichas.length % 3;
    d.fichas.unshift(normalizar({
      id: "local-" + Date.now(), protocolo: "TC-EX-" + String(1000 + d.fichas.length),
      criado_em: new Date().toISOString(), nome: nomes[i], cpf: "52998224725",
      nascimento: "10/05/1990", telefone: "5537991234567",
      endereco: "Rua das Flores, 100, Centro, Luz", mae: "Joana da Silva",
      vinculo: "CLT (carteira assinada)", empresa: "Supermercado Luz", cargo: "Caixa",
      tempo_emprego: "1 a 2 anos", renda: 2800 + i * 600, outras_parcelas: 300,
      produto: prods[i], valor: 4500 - i * 800, entrada: 500, parcelas: 12,
      historico_loja: "Não, é a primeira vez", ref1_nome: "Ana Paula", ref1_fone: "(37) 99999-0000",
      autorizou_consulta: true, origem: "link", status: "novo", visto: false, conferencia: {}
    }));
    gravarLocal(d);
    return Promise.resolve();
  }
};

var Loja = C.Nuvem.ativa ? NUVEM : LOCAL;

/* junta os parametros salvos no banco com os padroes da politica */
function politicaDe(regras) {
  var P = global.POLITICA;
  var p = Object.assign({}, P ? P.PADRAO : {}, (regras && regras.politica) || {});
  if (regras && regras.teto_pct) p.teto_renda_pct = Number(regras.teto_pct);
  if (regras && regras.juros_mes != null) p.juros_mes = Number(regras.juros_mes) || 0;
  return p;
}

global.LOJA = {
  politicaDe: politicaDe,
  Loja: Loja, NUVEM: NUVEM, LOCAL: LOCAL, numero: numero, normalizar: normalizar,
  erroSupabase: erroSupabase, cliente: cliente, EQUIPE: EQUIPE, DOMINIO: DOMINIO
};
})(window);
