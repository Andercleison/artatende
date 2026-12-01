// Chat da assistente virtual da ART (balãozinho no canto da tela).
// Fala com o Worker "art-atendente". Não guarda nada no servidor: a conversa fica só
// nesta aba do navegador (sessionStorage) e some ao fechar.
// Sem chave nenhuma aqui: este arquivo é público.
(function () {
  'use strict';

  // Endereço do Worker publicado. Enquanto estiver vazio, o chat só aparece no teste local.
  var ENDPOINT_PRODUCAO = 'https://art-atendente.artatende.workers.dev/conversa';
  var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  // No computador usa a IA simulada; com ?ia=real no endereço, usa a IA de verdade.
  var ENDPOINT = local && !/[?&]ia=real\b/.test(location.search) ? '/conversa' : ENDPOINT_PRODUCAO;
  if (!ENDPOINT) return;

  var ZAP = '5569992357643';
  var CHAVE = 'art-chat-v1';

  var estado = carregar() || { historico: [], contato: {}, passar: false, aberto: false };

  function carregar() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE)); } catch (e) { return null; }
  }
  function salvar() {
    try { sessionStorage.setItem(CHAVE, JSON.stringify(estado)); } catch (e) {}
  }

  var css = '' +
    '.artc-bt{position:fixed;right:18px;bottom:88px;z-index:11;display:flex;align-items:center;gap:8px;' +
    'background:#FDD800;color:#12161C;border:0;border-radius:999px;padding:12px 18px;font:700 15px "Segoe UI",system-ui,sans-serif;' +
    'box-shadow:0 6px 18px rgba(0,0,0,.25);cursor:pointer}' +
    '.artc-bt svg{width:20px;height:20px}' +
    '.artc-painel{position:fixed;right:18px;bottom:18px;z-index:12;width:370px;max-width:calc(100vw - 24px);' +
    'height:560px;max-height:calc(100vh - 36px);background:#fff;border-radius:16px;overflow:hidden;display:none;' +
    'flex-direction:column;box-shadow:0 12px 40px rgba(18,22,28,.35);font:15px/1.45 "Segoe UI",system-ui,sans-serif;color:#12161C}' +
    '.artc-painel.aberto{display:flex}' +
    '.artc-topo{background:#12161C;color:#fff;padding:12px 14px;display:flex;align-items:center;gap:10px}' +
    '.artc-topo img{width:34px;height:34px;border-radius:6px}' +
    '.artc-topo b{display:block;font-size:15px}.artc-topo small{color:#c9ccd3;font-size:12px}' +
    '.artc-fechar{margin-left:auto;background:none;border:0;color:#fff;font-size:24px;cursor:pointer;line-height:1;padding:4px 8px}' +
    '.artc-msgs{flex:1;overflow-y:auto;padding:14px;background:#f6f6f3;display:flex;flex-direction:column;gap:8px}' +
    '.artc-m{max-width:85%;padding:9px 12px;border-radius:12px;white-space:pre-wrap;word-wrap:break-word}' +
    '.artc-m a{color:inherit;font-weight:600}' +
    '.artc-ia{background:#fff;border:1px solid #e4e4de;align-self:flex-start;border-bottom-left-radius:4px}' +
    '.artc-eu{background:#12161C;color:#fff;align-self:flex-end;border-bottom-right-radius:4px}' +
    '.artc-pensando{color:#5b6270;font-style:italic;align-self:flex-start}' +
    '.artc-zap{display:flex;align-items:center;justify-content:center;gap:8px;margin:0 12px 8px;padding:10px;border-radius:10px;' +
    'background:#1fae53;color:#fff;font-weight:700;text-decoration:none}' +
    '.artc-zap.discreto{background:none;color:#1a9748;padding:4px;font-weight:600;font-size:13px}' +
    '.artc-form{display:flex;gap:8px;padding:10px 12px;border-top:1px solid #e4e4de}' +
    '.artc-form textarea{flex:1;resize:none;border:1px solid #d6d6cf;border-radius:10px;padding:9px 10px;font:inherit;height:42px}' +
    '.artc-form button{background:#FDD800;border:0;border-radius:10px;padding:0 14px;font-weight:700;cursor:pointer}' +
    '.artc-form button:disabled{opacity:.5;cursor:default}' +
    '.artc-aviso{font-size:11px;color:#8a909b;text-align:center;padding:0 12px 8px}' +
    '@media (max-width:760px){.artc-bt span{display:none}.artc-bt{padding:14px}' +
    '.artc-painel{right:0;bottom:0;width:100vw;max-width:100vw;height:100%;max-height:100%;border-radius:0}}';
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  var bt = document.createElement('button');
  bt.className = 'artc-bt';
  bt.type = 'button';
  bt.setAttribute('aria-label', 'Abrir o chat da ART');
  bt.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">' +
    '<path d="M4 5h16v11H9l-5 4z" stroke-linejoin="round"/></svg><span>Tire suas dúvidas</span>';

  var painel = document.createElement('div');
  painel.className = 'artc-painel';
  painel.setAttribute('role', 'dialog');
  painel.setAttribute('aria-label', 'Chat da assistente virtual da ART');
  painel.innerHTML =
    '<div class="artc-topo"><img src="logo-art.svg" alt=""><div><b>Assistente virtual da ART</b>' +
    '<small>Responde na hora. Preço e prazo, só com o Ander.</small></div>' +
    '<button class="artc-fechar" type="button" aria-label="Fechar">&times;</button></div>' +
    '<div class="artc-msgs" aria-live="polite"></div>' +
    '<a class="artc-zap discreto" target="_blank" rel="noopener">Prefere falar direto com o Ander? Chamar no WhatsApp</a>' +
    '<form class="artc-form"><textarea rows="1" maxlength="800" placeholder="Escreva sua mensagem" aria-label="Sua mensagem"></textarea>' +
    '<button type="submit">Enviar</button></form>' +
    '<div class="artc-aviso">Assistente automática. Não envie CPF, senhas ou dados de cartão.</div>';

  document.body.appendChild(bt);
  document.body.appendChild(painel);

  var msgs = painel.querySelector('.artc-msgs');
  var zap = painel.querySelector('.artc-zap');
  var form = painel.querySelector('form');
  var campo = form.querySelector('textarea');
  var enviar = form.querySelector('button');
  var ocupado = false;

  function escapar(t) {
    return String(t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // Só vira link endereço do próprio site da ART.
  function comLinks(t) {
    return escapar(t).replace(/https:\/\/(www\.)?artatende\.tec\.br[^\s<]*/g, function (u) {
      var limpo = u.replace(/[.,;:!?)]+$/, '');
      var resto = u.slice(limpo.length);
      return '<a href="' + limpo + '" target="_blank" rel="noopener">' + limpo + '</a>' + resto;
    });
  }

  function linkZap() {
    var c = estado.contato || {};
    var linhas = ['Olá, Ander! Conversei com a assistente no site da ART.'];
    if (c.nome) linhas.push('Nome: ' + c.nome);
    if (c.empresa) linhas.push('Empresa: ' + c.empresa);
    if (c.ramo) linhas.push('Ramo: ' + c.ramo);
    if (c.necessidade) linhas.push('O que preciso: ' + c.necessidade);
    if (linhas.length === 1) linhas.push('Quero saber mais sobre um sistema para a minha empresa.');
    return 'https://api.whatsapp.com/send?phone=' + ZAP + '&text=' + encodeURIComponent(linhas.join('\n'));
  }

  function desenhar() {
    msgs.innerHTML = '';
    estado.historico.forEach(function (m) {
      var d = document.createElement('div');
      d.className = 'artc-m ' + (m.papel === 'cliente' ? 'artc-eu' : 'artc-ia');
      d.innerHTML = comLinks(m.texto);
      msgs.appendChild(d);
    });
    if (ocupado) {
      var p = document.createElement('div');
      p.className = 'artc-pensando';
      p.textContent = 'digitando...';
      msgs.appendChild(p);
    }
    zap.href = linkZap();
    if (estado.passar) {
      zap.className = 'artc-zap';
      zap.textContent = 'Falar com o Ander no WhatsApp (resumo pronto)';
    } else {
      zap.className = 'artc-zap discreto';
      zap.textContent = 'Prefere falar direto com o Ander? Chamar no WhatsApp';
    }
    enviar.disabled = ocupado;
    msgs.scrollTop = msgs.scrollHeight;
  }

  function pedir(mensagem) {
    ocupado = true;
    desenhar();
    var historicoAntes = estado.historico.slice(0, mensagem ? -1 : undefined);
    return fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mensagem: mensagem, historico: historicoAntes, contato: estado.contato })
    })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        estado.historico.push({ papel: 'assistente', texto: d.texto || 'Não consegui responder agora. Tente de novo em instantes.' });
        if (d.contato) estado.contato = d.contato;
        if (d.passarParaAnder) estado.passar = true;
      })
      .catch(function () {
        estado.historico.push({ papel: 'assistente', texto: 'Estou sem conexão agora. Você pode falar direto com o Ander pelo WhatsApp, no botão abaixo.' });
      })
      .then(function () {
        ocupado = false;
        salvar();
        desenhar();
        campo.focus();
      });
  }

  function abrir() {
    estado.aberto = true;
    painel.classList.add('aberto');
    bt.style.display = 'none';
    salvar();
    if (!estado.historico.length) pedir('');
    else desenhar();
    campo.focus();
  }
  function fechar() {
    estado.aberto = false;
    painel.classList.remove('aberto');
    bt.style.display = '';
    salvar();
  }

  bt.addEventListener('click', abrir);
  painel.querySelector('.artc-fechar').addEventListener('click', fechar);
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var t = campo.value.trim();
    if (!t || ocupado) return;
    campo.value = '';
    estado.historico.push({ papel: 'cliente', texto: t });
    pedir(t);
  });
  campo.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); }
  });

  if (estado.aberto) abrir();
})();
