(function() {
  "use strict";
  var CHAVE = "demo-banco";
  var VERSAO_DADOS = window.DEMO_DADOS && window.DEMO_DADOS.__versao || "1";
  var MODULOS = ["compras", "financeiro", "fabrica", "obra", "crm", "acompanhamento", "estoque"];
  var USUARIO = { u: "demo", n: "Visitante Demo", r: "admin" };
  function copia(o) {
    return JSON.parse(JSON.stringify(o));
  }
  function agora() {
    return (/* @__PURE__ */ new Date()).toISOString();
  }
  function deslocarDatas(o, dias) {
    if (!dias) return o;
    var ms = dias * 864e5;
    function d(s) {
      var m = /^(\d{4}-\d{2}-\d{2})(T[\d:.]+Z)?$/.exec(s);
      if (!m) return s;
      var t = Date.parse(m[1] + (m[2] || "T12:00:00.000Z"));
      if (!isFinite(t)) return s;
      var n = new Date(t + ms).toISOString();
      return m[2] ? n : n.slice(0, 10);
    }
    (function anda(x) {
      if (Array.isArray(x)) {
        for (var i = 0; i < x.length; i++) {
          if (typeof x[i] === "string") x[i] = d(x[i]);
          else if (x[i] && typeof x[i] === "object") anda(x[i]);
        }
        return;
      }
      var meses = {};
      Object.keys(x).forEach(function(k) {
        var v = x[k];
        if (typeof v === "string") x[k] = d(v);
        else if (v && typeof v === "object") anda(v);
        if (/^\d{4}-\d{2}$/.test(k)) {
          meses[new Date(Date.parse(k + "-15T12:00:00Z") + ms).toISOString().slice(0, 7)] = x[k];
          delete x[k];
        }
      });
      Object.keys(meses).forEach(function(k) {
        x[k] = meses[k];
      });
    })(o);
    return o;
  }
  function diasDesdeABase() {
    var base = window.DEMO_DADOS && window.DEMO_DADOS.__dataBase;
    if (!base) return 0;
    var h = /* @__PURE__ */ new Date();
    var hoje = Date.UTC(h.getFullYear(), h.getMonth(), h.getDate());
    var dias = Math.round((hoje - Date.parse(base + "T00:00:00Z")) / 864e5);
    return Math.floor(dias / 7) * 7;
  }
  function sementes() {
    var d = copia(window.DEMO_DADOS || {});
    delete d.__versao;
    delete d.__dataBase;
    deslocarDatas(d, diasDesdeABase());
    var t = agora();
    Object.keys(d).forEach(function(k) {
      if (d[k] && typeof d[k] === "object" && !Array.isArray(d[k]) && !d[k].atualizadoEm) d[k].atualizadoEm = t;
    });
    return d;
  }
  var banco = null;
  function lerBanco() {
    if (banco) return banco;
    try {
      var b = JSON.parse(localStorage.getItem(CHAVE) || "null");
      if (b && b.versao === VERSAO_DADOS && b.registros) {
        banco = b;
        return banco;
      }
    } catch (e) {
    }
    banco = { versao: VERSAO_DADOS, registros: sementes() };
    gravarBanco();
    return banco;
  }
  function gravarBanco() {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(banco));
    } catch (e) {
      console.warn("[demo] navegador sem espaco para guardar a demo", e);
    }
  }
  window.addEventListener("storage", function(ev) {
    if (ev.key === CHAVE) banco = null;
  });
  function registro(sis) {
    var b = lerBanco();
    var k = sis;
    if (!b.registros[k] && b.registros[k + "_teste"]) k = k + "_teste";
    if (!b.registros[k] && /_teste$/.test(k) && b.registros[k.replace(/_teste$/, "")]) k = k.replace(/_teste$/, "");
    return { chave: k, dados: b.registros[k] };
  }
  function b64url(txt) {
    var bytes = new TextEncoder().encode(txt), bin = "";
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function cracha() {
    return b64url(JSON.stringify({
      u: USUARIO.u,
      n: USUARIO.n,
      r: USUARIO.r,
      m: MODULOS,
      a: ["compras"],
      exp: Date.now() + 8 * 3600 * 1e3
    })) + ".demonstracao";
  }
  function resp(obj, cod) {
    return Promise.resolve(new Response(
      JSON.stringify(obj == null ? {} : obj),
      { status: cod || 200, headers: { "Content-Type": "application/json" } }
    ));
  }
  function cab(op, nome) {
    var h = op && op.headers || {};
    if (h.get) return h.get(nome) || "";
    var achou = "";
    Object.keys(h).forEach(function(k) {
      if (k.toLowerCase() === nome.toLowerCase()) achou = h[k];
    });
    return achou || "";
  }
  function corpo(op) {
    try {
      return JSON.parse(op && op.body && typeof op.body === "string" ? op.body : "{}");
    } catch (e) {
      return {};
    }
  }
  function lerArquivoComoEndereco(arq) {
    return new Promise(function(ok) {
      if (!arq || !arq.size) {
        ok("");
        return;
      }
      if (arq.size > 1.5 * 1024 * 1024) {
        ok(URL.createObjectURL(arq));
        return;
      }
      var fr = new FileReader();
      fr.onload = function() {
        ok(String(fr.result || ""));
      };
      fr.onerror = function() {
        ok(URL.createObjectURL(arq));
      };
      fr.readAsDataURL(arq);
    });
  }
  function dadosDe(sis) {
    var r = registro(sis);
    return r.dados || null;
  }
  var PAL_CONTRATO = /contrato/i, PAL_MEDICAO = /medi[cç][aã]o/i;
  function obraParaEstoque(data) {
    var lista = data && Array.isArray(data.contratos) ? data.contratos : [];
    return { atualizadoEm: data && data.atualizadoEm || "", contratos: lista.filter(function(c) {
      return c && !c.excluido;
    }).map(function(c) {
      var ct = c.contrato && typeof c.contrato === "object" ? c.contrato : {};
      return { id: c.id, ct: c.ct || "", ano: c.ano || "", cliente: c.cliente || "", status: c.status || "", proposta: ct.proposta || "" };
    }) };
  }
  function obraParaAcompanhamento(data) {
    var lista = data && Array.isArray(data.contratos) ? data.contratos : [];
    return { atualizadoEm: data && data.atualizadoEm || "", contratos: lista.filter(function(c) {
      return c && !c.excluido;
    }).map(function(c) {
      var ct = c.contrato && typeof c.contrato === "object" ? c.contrato : {};
      return {
        id: c.id,
        ct: c.ct || "",
        ano: c.ano || "",
        cliente: c.cliente || "",
        coord: c.coord || "",
        status: c.status || "",
        fechamento: c.fechamento || "",
        entrega: c.entrega || "",
        proposta: ct.proposta || "",
        cidadeUF: ct.cidadeUF || "",
        endereco: ct.endereco || "",
        contato: ct.contato || "",
        docs: (Array.isArray(c.docs) ? c.docs : []).filter(function(d) {
          return d && !PAL_CONTRATO.test(String(d.tipo || "")) && (PAL_MEDICAO.test(String(d.tipo || "")) || PAL_MEDICAO.test(String(d.nome || "")));
        }).map(function(d) {
          return { id: d.id, tipo: d.tipo || "", nome: d.nome || "", url: d.url || "", tamanho: d.tamanho || 0, quando: d.quando || "" };
        })
      };
    }) };
  }
  function mmDoVao(v) {
    var n = parseFloat(String(v == null ? "" : v).replace(/\./g, "").replace(",", "."));
    return isFinite(n) && n > 0 ? n : null;
  }
  function menorDoVao(l) {
    var n = l.map(mmDoVao).filter(function(x) {
      return x !== null;
    });
    return n.length ? Math.min.apply(null, n) : null;
  }
  function acompanhamentoParaFabrica(data) {
    var lista = data && Array.isArray(data.acompanhamentos) ? data.acompanhamentos : [];
    return { atualizadoEm: data && data.atualizadoEm || "", obras: lista.map(function(a) {
      var esq = (Array.isArray(a.esquadrias) ? a.esquadrias : []).filter(function(e) {
        return e && !e.foraDaRevisao;
      });
      return { ctoId: a.ctoId || "", ct: a.ct || "", esquadrias: esq.map(function(e) {
        var L = menorDoVao([e.lCima, e.lMeio, e.lBaixo]), H = menorDoVao([e.hEsq, e.hCentro, e.hDir]);
        var fL = mmDoVao(e.folgaL), fH = mmDoVao(e.folgaH);
        return {
          tipo: e.tipo || e.tipoPdf || "",
          local: e.local || "",
          etapa: e.etapa || "medir",
          vaoL: L,
          vaoH: H,
          prodL: L !== null && fL !== null ? L - fL : null,
          prodH: H !== null && fH !== null ? H - fH : null,
          visto: e.etapa === "producao" && e.visto ? { quem: e.visto.quem || "", quando: e.visto.quando || "" } : null
        };
      }) };
    }) };
  }
  function semAcento(s) {
    return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  }
  function acompanhamentoParaObra(data) {
    var lista = data && Array.isArray(data.acompanhamentos) ? data.acompanhamentos : [];
    return { atualizadoEm: data && data.atualizadoEm || "", obras: lista.map(function(a) {
      var esq = (Array.isArray(a.esquadrias) ? a.esquadrias : []).filter(function(e) {
        return e && !e.foraDaRevisao;
      });
      var vis = (Array.isArray(a.visitas) ? a.visitas : []).filter(function(v) {
        return v && v.data && semAcento(v.tipo) === "medicao";
      }).sort(function(x, y) {
        return String(y.data).localeCompare(String(x.data));
      });
      return {
        ctoId: a.ctoId || "",
        ct: a.ct || "",
        vaos: esq.length,
        vaosMedidos: esq.filter(function(e) {
          return String(e.etapa || "medir") !== "medir";
        }).length,
        dataMedicao: vis.length ? String(vis[0].data) : ""
      };
    }) };
  }
  function contaDoPedido(c, pid) {
    if (!c) return false;
    if (c.origemCompras && c.origemCompras.pedido) return c.origemCompras.pedido === pid;
    return String(c.id || "").indexOf("cp-" + pid + "-") === 0;
  }
  function contaJaPaga(c) {
    if (Array.isArray(c.baixas) && c.baixas.some(function(b) {
      return (Number(b && b.valor) || 0) > 0;
    })) return true;
    return !!c.dtPag;
  }
  function pagoDaConta(c) {
    if (Array.isArray(c.baixas) && c.baixas.length) return Math.round(c.baixas.reduce(function(a, b) {
      return a + (Number(b && b.valor) || 0);
    }, 0) * 100) / 100;
    if (c.dtPag) return Number(c.valorPago != null ? c.valorPago : c.valor) || 0;
    return 0;
  }
  function situacaoDasContasDoCompras(fin) {
    return (fin && Array.isArray(fin.pagar) ? fin.pagar : []).filter(function(c) {
      return !!(c && (c.origemCompras && c.origemCompras.pedido || /^cp-/.test(String(c.id || ""))));
    }).map(function(c) {
      var ult = Array.isArray(c.baixas) && c.baixas.length ? c.baixas.map(function(b) {
        return String(b && b.data || "");
      }).sort().pop() : String(c.dtPag || "");
      var oc = c.origemCompras || {};
      return {
        id: String(c.id || ""),
        pedido: oc.pedido || "",
        parcela: oc.parcela || "",
        valor: Number(c.valor) || 0,
        venc: String(c.venc || ""),
        pago: pagoDaConta(c),
        pagoEm: ult || ""
      };
    });
  }
  function comprasAPagar(c) {
    var r = registro("financeiro_teste");
    var fin = r.dados || { pagar: [] };
    if (!Array.isArray(fin.pagar)) fin.pagar = [];
    var quem = USUARIO.n, hoje = agora(), feito = { criadas: 0, atualizadas: 0, removidas: 0, intocadas: 0, erros: [] };
    (Array.isArray(c.pedidos) ? c.pedidos : []).forEach(function(p) {
      var pid = String(p && p.pedidoId || "");
      if (!pid) return;
      var parcelas = Array.isArray(p.parcelas) ? p.parcelas : [];
      var total = Math.round(parcelas.reduce(function(a, x) {
        return a + (Number(x && x.valor) || 0);
      }, 0) * 100) / 100;
      var desc = "Compra " + (p.material ? p.material + " · " : "") + (p.obra || "") + (p.contrato ? " (CT " + p.contrato + ")" : "");
      var ids = {};
      parcelas.forEach(function(x, i) {
        var parId = String(x && x.id || "");
        var valor = Math.round((Number(x.valor) || 0) * 100) / 100;
        if (!parId || !(valor > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(String(x.venc || ""))) return;
        var id = "cp-" + pid + "-" + parId;
        ids[id] = 1;
        var novo = {
          parentId: "cp-" + pid,
          desc,
          forn: p.fornecedor || "",
          doc: p.nrPedido || "",
          totalParcelas: parcelas.length,
          totalValor: total,
          parcelaDesc: x.desc || "Parcela " + (i + 1) + "/" + parcelas.length,
          valor,
          venc: x.venc
        };
        var pago = x.pago && /^\d{4}-\d{2}-\d{2}$/.test(String(x.pago.data || "")) ? x.pago : null;
        var ja = fin.pagar.find(function(k) {
          return k && k.id === id;
        });
        if (ja && contaJaPaga(ja)) {
          feito.intocadas++;
          return;
        }
        if (!ja) {
          ja = Object.assign({ id, cat: "fornecedores", conta: "", obs: "Veio do Compras (pedido feito por " + quem + ")", dtPag: null }, novo);
          fin.pagar.push(ja);
          feito.criadas++;
        } else {
          Object.assign(ja, novo);
          feito.atualizadas++;
        }
        ja.origemCompras = { pedido: pid, parcela: parId, em: hoje, por: quem };
        if (pago) {
          ja.dtPag = pago.data;
          ja.valorPago = valor;
          ja.conta = pago.conta;
          ja.baixas = [{ id: "cpb" + Date.now().toString(36), data: pago.data, valor, conta: pago.conta, obs: "Pago pelo Compras" }];
        }
      });
      fin.pagar = fin.pagar.filter(function(k) {
        if (!contaDoPedido(k, pid) || ids[k.id]) return true;
        if (contaJaPaga(k)) {
          feito.intocadas++;
          return true;
        }
        feito.removidas++;
        return false;
      });
    });
    (Array.isArray(c.cancelar) ? c.cancelar : []).forEach(function(pid) {
      fin.pagar = fin.pagar.filter(function(k) {
        if (!contaDoPedido(k, String(pid))) return true;
        if (contaJaPaga(k)) {
          feito.intocadas++;
          return true;
        }
        feito.removidas++;
        return false;
      });
    });
    fin.atualizadoEm = hoje;
    lerBanco().registros[r.chave || "financeiro_teste"] = fin;
    gravarBanco();
    return { ok: true, feito, contas: situacaoDasContasDoCompras(fin) };
  }
  function svgUrl(corpo2, w, h) {
    var s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + " " + h + '" width="' + w + '" height="' + h + '"><rect width="' + w + '" height="' + h + '" fill="#fff"/>' + corpo2 + "</svg>";
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);
  }
  function hashDe(t) {
    var h = 0;
    for (var i = 0; i < t.length; i++) h = h * 31 + t.charCodeAt(i) | 0;
    return Math.abs(h);
  }
  function figuraPerfil(id) {
    var h = hashDe(id), L = 120 + h % 90, A = 60 + (h >> 3) % 60, x = (370 - L) / 2, y = (278 - A) / 2;
    var c = '<g fill="#d9dde2" stroke="#12161C" stroke-width="3"><rect x="' + x + '" y="' + y + '" width="' + L + '" height="' + A + '" rx="4"/>';
    var n = 2 + h % 3, w = (L - 12 * (n + 1)) / n;
    for (var i = 0; i < n; i++) c += '<rect x="' + (x + 12 + i * (w + 12)) + '" y="' + (y + 12) + '" width="' + w + '" height="' + (A - 24) + '" fill="#fff" rx="2"/>';
    c += '<rect x="' + (x - 18) + '" y="' + (y + A - 14) + '" width="18" height="14"/><rect x="' + (x + L) + '" y="' + (y + A - 14) + '" width="18" height="14"/></g><text x="185" y="262" text-anchor="middle" font-family="Arial" font-size="15" fill="#555">' + esc(id.replace(/^demo-(perfil|comp)-/, "")) + "</text>";
    return svgUrl(c, 370, 278);
  }
  function figuraComponente(id) {
    var c = '<g fill="#d9dde2" stroke="#12161C" stroke-width="3"><circle cx="185" cy="125" r="62"/><circle cx="185" cy="125" r="22" fill="#fff"/><rect x="110" y="190" width="150" height="22" rx="6"/></g><text x="185" y="262" text-anchor="middle" font-family="Arial" font-size="15" fill="#555">' + esc(id.replace(/^demo-comp-/, "")) + "</text>";
    return svgUrl(c, 370, 278);
  }
  function figuraCroqui(id) {
    var t = id.toLowerCase(), c = "", X = 70, Y = 30, W = 230, H = 200;
    var linha = 'stroke="#12161C" stroke-width="3" fill="none"';
    c += '<rect x="' + X + '" y="' + Y + '" width="' + W + '" height="' + H + '" ' + linha + "/>";
    function folhas(n) {
      for (var i = 1; i < n; i++) c += '<line x1="' + (X + W * i / n) + '" y1="' + Y + '" x2="' + (X + W * i / n) + '" y2="' + (Y + H) + '" ' + linha + "/>";
      for (var j = 0; j < n; j++) {
        var cx = X + W * (j + 0.5) / n, d = (j % 2 ? -1 : 1) * 18;
        c += '<path d="M' + (cx - d) + " " + (Y + H / 2) + " L" + (cx + d) + " " + (Y + H / 2) + " M" + (cx + d * 0.5) + " " + (Y + H / 2 - 8) + " L" + (cx + d) + " " + (Y + H / 2) + " L" + (cx + d * 0.5) + " " + (Y + H / 2 + 8) + '" stroke="#0E7C7B" stroke-width="2.5" fill="none"/>';
      }
    }
    if (/4f|4 folhas/.test(t)) folhas(4);
    else if (/maxim|basc/.test(t)) c += '<path d="M' + X + " " + (Y + H) + " L" + (X + W / 2) + " " + Y + " L" + (X + W) + " " + (Y + H) + '" stroke="#0E7C7B" stroke-width="2.5" fill="none" stroke-dasharray="8 6"/>';
    else if (/giro/.test(t)) c += '<path d="M' + (X + W) + " " + Y + " L" + X + " " + (Y + H / 2) + " L" + (X + W) + " " + (Y + H) + '" stroke="#0E7C7B" stroke-width="2.5" fill="none" stroke-dasharray="8 6"/>';
    else if (/pivo/.test(t)) c += '<line x1="' + (X + W * 0.3) + '" y1="' + Y + '" x2="' + (X + W * 0.3) + '" y2="' + (Y + H) + '" stroke="#0E7C7B" stroke-width="2.5" stroke-dasharray="8 6"/>';
    else folhas(2);
    return svgUrl(c, 370, 260);
  }
  function linksDeFiguras(ids, tipo) {
    var links = {};
    (Array.isArray(ids) ? ids : []).forEach(function(id) {
      id = String(id || "");
      if (!id) return;
      links[id] = tipo === "croqui" ? figuraCroqui(id) : /^demo-comp-/.test(id) ? figuraComponente(id) : figuraPerfil(id);
    });
    return { links };
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function(c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function acao(nome, op, sis) {
    var c = corpo(op);
    var b = lerBanco();
    var extra = (b.registros.__acoes || {})[nome];
    switch (nome) {
      case "obras-do-compras":
      case "obras-do-estoque":
        return resp(obraParaEstoque(dadosDe("obra_teste")));
      case "obras-do-acompanhamento":
        return resp(obraParaAcompanhamento(dadosDe("obra_teste")));
      case "medicao-para-obra":
        return resp(acompanhamentoParaObra(dadosDe("acompanhamento_teste")));
      case "medicao-para-fabrica":
        return resp(acompanhamentoParaFabrica(dadosDe("acompanhamento_teste")));
      case "compras-situacao":
        return resp({ contas: situacaoDasContasDoCompras(dadosDe("financeiro_teste")) });
      case "compras-a-pagar":
        return resp(comprasAPagar(c));
      case "perfis-links":
        return resp(linksDeFiguras(c.ids, "perfil"));
      case "croquis-links":
        return resp(linksDeFiguras(c.ids, "croqui"));
      case "login":
        return resp({ token: cracha(), nome: USUARIO.n, username: USUARIO.u, role: USUARIO.r, modulos: MODULOS });
      case "sessao-outras":
        return resp({ outras: 0 });
      case "sessao-entrar":
      case "sessao-sair":
        return resp({ ok: true });
      case "sessao-sinal":
        return resp({ ok: true, derrubado: false });
      case "sessao-lista":
        return resp({ sessoes: [{
          sessionId: "demo",
          nome: USUARIO.n,
          username: USUARIO.u,
          sistema: "portal",
          ambiente: "teste",
          inicio: agora(),
          ultimo: agora()
        }], historico: [] });
      case "abrir-anexo":
        return resp({ url: c.url || "", abrir: c.url || "" });
      case "assinar-envio":
        return resp({
          signature: "demo",
          api_key: "demo",
          timestamp: Math.floor(Date.now() / 1e3),
          folder: c.pasta || "demo",
          type: "private",
          conta: "demo"
        });
      case "excluir-anexo":
      case "anotar-acesso":
      case "proteger-anexos":
        return resp({ ok: true });
      case "definir-senha":
        return resp({ ok: true });
      case "ver-como":
        return resp({ erro: "Na demonstração esta função fica desligada." }, 403);
      default:
        if (extra !== void 0) return resp(extra);
        return resp({ ok: true, obras: [], itens: [], lista: [], links: {}, acessos: [] });
    }
  }
  var fetchDeVerdade = window.fetch.bind(window);
  window.fetch = function(entrada, op) {
    op = op || {};
    var url = String(entrada && entrada.url || entrada || "");
    if (entrada && entrada.method && !op.method) op.method = entrada.method;
    var metodo = String(op.method || "GET").toUpperCase();
    if (/versao\.json/.test(url)) return resp({ versao: "demonstracao" });
    if (url.indexOf("servidor.demo.invalid") >= 0) {
      var sis = cab(op, "X-Sistema");
      var x = cab(op, "X-Action");
      if (x) return acao(x, op, sis);
      if (metodo === "GET") {
        var r = registro(sis);
        return resp(r.dados ? copia(r.dados) : { atualizadoEm: agora() });
      }
      if (metodo === "PATCH" || metodo === "POST" || metodo === "PUT") {
        var c = corpo(op);
        if (c && c.data) {
          var rr = registro(sis);
          var dados = c.data;
          if (dados && typeof dados === "object") dados.atualizadoEm = agora();
          lerBanco().registros[rr.chave || sis] = dados;
          gravarBanco();
          return resp({ ok: true, atualizadoEm: dados.atualizadoEm });
        }
        return resp({ ok: true });
      }
      return resp({ ok: true });
    }
    if (url.indexOf("api.cloudinary.com") >= 0) {
      var arq = null;
      try {
        if (op.body && op.body.get) arq = op.body.get("file");
      } catch (e) {
      }
      return lerArquivoComoEndereco(arq).then(function(end) {
        var nome = arq && arq.name || "arquivo";
        return resp({
          secure_url: end,
          url: end,
          public_id: "demo/" + Date.now(),
          bytes: arq && arq.size || 0,
          format: (nome.split(".").pop() || "").toLowerCase(),
          resource_type: "raw",
          original_filename: nome
        });
      });
    }
    var mesmoSite = true;
    try {
      mesmoSite = new URL(url, location.href).origin === location.origin;
    } catch (e) {
    }
    if (mesmoSite || /^(data|blob):/.test(url)) return fetchDeVerdade(entrada, op);
    console.info("[demo] pedido para fora bloqueado:", url);
    return resp({ erro: "Desligado na demonstração" }, 404);
  };
  try {
    if (navigator.sendBeacon) navigator.sendBeacon = function() {
      return true;
    };
  } catch (e) {
  }
  document.addEventListener("DOMContentLoaded", function() {
    var logo = document.querySelector(".login-logo");
    if (logo) logo.innerHTML = '<img src="logo-art.svg" alt="ART">';
    var u = document.getElementById("login-user"), s = document.getElementById("login-pass");
    if (u && s) {
      let preencher = function() {
        if (!u.value) u.value = "demo";
        if (!s.value) s.value = "demo";
      };
      preencher();
      var tela = document.getElementById("login-screen");
      if (tela && window.MutationObserver) {
        new MutationObserver(function() {
          if (tela.classList.contains("active")) setTimeout(preencher, 0);
        }).observe(tela, { attributes: true, attributeFilter: ["class"] });
      }
      setInterval(function() {
        if (tela && tela.classList.contains("active") && document.activeElement !== u && document.activeElement !== s) preencher();
      }, 1e3);
      var botao = document.getElementById("login-btn");
      if (botao) botao.addEventListener("click", preencher, true);
      s.addEventListener("keydown", function(e) {
        if (e.key === "Enter") preencher();
      }, true);
      var dica = document.createElement("div");
      dica.className = "demo-acesso";
      dica.innerHTML = "<b>Demonstração.</b> Usuário e senha já preenchidos — é só clicar em <b>Entrar</b>. Tudo aqui é fictício; o que você alterar fica só neste navegador.";
      var btn = document.getElementById("login-btn");
      if (btn && btn.parentNode) btn.parentNode.insertBefore(dica, btn.nextSibling);
    }
  });
  window.demoRecomecar = function() {
    try {
      localStorage.removeItem(CHAVE);
      Object.keys(localStorage).forEach(function(k) {
        if (/^(art|fin|portal)-/.test(k)) localStorage.removeItem(k);
      });
      Object.keys(sessionStorage).forEach(function(k) {
        sessionStorage.removeItem(k);
      });
    } catch (e) {
    }
    (window.top || window).location.reload();
  };
  window.__demoBanco = function() {
    return lerBanco();
  };
})();
