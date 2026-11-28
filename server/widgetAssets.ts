/**
 * Standalone Embeddable Widget Script (/widget.js) and Independent Test Host Page (/widget-test.html).
 * Strictly uses safe DOM creation APIs (textContent / createElement) inside an isolated Shadow DOM.
 */

export function buildEmbeddableWidgetScript(): string {
  return `(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  var scriptEl =
    document.currentScript ||
    document.querySelector('script[data-nech-widget]');
  if (!scriptEl) return;

  var widgetId = (scriptEl.getAttribute('data-nech-widget') || '').trim();
  if (!/^nw_[a-zA-Z0-9_-]{8,64}$/.test(widgetId)) return;

  var preventDuplicateId = 'nech-widget-host-' + widgetId;
  if (document.getElementById(preventDuplicateId)) return;

  var apiBase = '';
  try {
    apiBase = new URL(scriptEl.src, window.location.href).origin;
  } catch (e) {
    apiBase = window.location.origin;
  }

  var STORAGE_KEY = 'nech_widget_session_' + widgetId;
  var MAX_MSG_CHARS = 1000;

  var state = {
    isOpen: false,
    isLoadingConfig: true,
    isSending: false,
    errorText: '',
    lastFailedMessage: '',
    config: null,
    companyName: '',
    visitorToken: '',
    conversationId: '',
    attendanceMode: 'bot',
    messages: [],
    pollTimer: null
  };

  function loadStoredSession() {
    try {
      var raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed.visitorToken === 'string') {
        state.visitorToken = parsed.visitorToken;
        state.conversationId = parsed.conversationId || '';
      }
    } catch (e) {}
  }

  function saveStoredSession() {
    try {
      if (state.visitorToken) {
        window.sessionStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            visitorToken: state.visitorToken,
            conversationId: state.conversationId
          })
        );
      } else {
        window.sessionStorage.removeItem(STORAGE_KEY);
      }
    } catch (e) {}
  }

  function safeHexColor(val) {
    return typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim())
      ? val.trim()
      : '#4F46E5';
  }

  function formatTime(iso) {
    try {
      var d = iso ? new Date(iso) : new Date();
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return '';
    }
  }

  loadStoredSession();

  var host = document.createElement('div');
  host.id = preventDuplicateId;
  host.style.position = 'fixed';
  host.style.zIndex = '2147483000';
  host.style.bottom = '20px';
  host.style.right = '20px';
  document.body.appendChild(host);

  var shadow = host.attachShadow({ mode: 'open' });

  var styleEl = document.createElement('style');
  shadow.appendChild(styleEl);

  var rootEl = document.createElement('div');
  rootEl.className = 'nw-root';
  shadow.appendChild(rootEl);

  var panelEl = document.createElement('section');
  panelEl.className = 'nw-panel';
  panelEl.setAttribute('aria-label', 'Chat de atendimento');
  panelEl.style.display = 'none';

  var headerEl = document.createElement('header');
  headerEl.className = 'nw-header';

  var headerInfoEl = document.createElement('div');
  headerInfoEl.className = 'nw-header-info';

  var titleEl = document.createElement('div');
  titleEl.className = 'nw-title';
  var subtitleEl = document.createElement('div');
  subtitleEl.className = 'nw-subtitle';
  headerInfoEl.appendChild(titleEl);
  headerInfoEl.appendChild(subtitleEl);

  var headerActionsEl = document.createElement('div');
  headerActionsEl.className = 'nw-header-actions';

  var resetBtn = document.createElement('button');
  resetBtn.type = 'button';
  resetBtn.className = 'nw-icon-btn';
  resetBtn.title = 'Nova conversa';
  resetBtn.textContent = '↻';

  var closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'nw-icon-btn';
  closeBtn.title = 'Fechar atendimento';
  closeBtn.textContent = '✕';

  headerActionsEl.appendChild(resetBtn);
  headerActionsEl.appendChild(closeBtn);
  headerEl.appendChild(headerInfoEl);
  headerEl.appendChild(headerActionsEl);

  var modeBannerEl = document.createElement('div');
  modeBannerEl.className = 'nw-mode-banner';
  modeBannerEl.style.display = 'none';

  var messagesEl = document.createElement('div');
  messagesEl.className = 'nw-messages';

  var errorBarEl = document.createElement('div');
  errorBarEl.className = 'nw-error-bar';
  errorBarEl.style.display = 'none';

  var formEl = document.createElement('form');
  formEl.className = 'nw-composer';

  var inputEl = document.createElement('textarea');
  inputEl.className = 'nw-input';
  inputEl.rows = 1;
  inputEl.maxLength = MAX_MSG_CHARS;

  var sendBtn = document.createElement('button');
  sendBtn.type = 'submit';
  sendBtn.className = 'nw-send-btn';
  sendBtn.textContent = 'Enviar';

  formEl.appendChild(inputEl);
  formEl.appendChild(sendBtn);

  var footerEl = document.createElement('div');
  footerEl.className = 'nw-footer';
  var footerText = document.createElement('span');
  footerText.textContent = 'Atendimento inteligente Nech Flow';
  var charCountEl = document.createElement('span');
  charCountEl.textContent = '0/' + MAX_MSG_CHARS;
  footerEl.appendChild(footerText);
  footerEl.appendChild(charCountEl);

  panelEl.appendChild(headerEl);
  panelEl.appendChild(modeBannerEl);
  panelEl.appendChild(messagesEl);
  panelEl.appendChild(errorBarEl);
  panelEl.appendChild(formEl);
  panelEl.appendChild(footerEl);

  var launcherBtn = document.createElement('button');
  launcherBtn.type = 'button';
  launcherBtn.className = 'nw-launcher';
  launcherBtn.setAttribute('aria-label', 'Abrir atendimento');
  launcherBtn.textContent = '💬';
  launcherBtn.style.display = 'none';

  rootEl.appendChild(panelEl);
  rootEl.appendChild(launcherBtn);

  function applyStyles(primaryColor, position) {
    var color = safeHexColor(primaryColor);
    if (position === 'bottom-left') {
      host.style.right = 'auto';
      host.style.left = '20px';
    } else {
      host.style.left = 'auto';
      host.style.right = '20px';
    }

    styleEl.textContent = [
      ':host { all: initial; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }',
      '.nw-root { display: flex; flex-direction: column; align-items: ' + (position === 'bottom-left' ? 'flex-start' : 'flex-end') + '; gap: 12px; }',
      '.nw-launcher { width: 58px; height: 58px; border-radius: 9999px; border: none; background: ' + color + '; color: #ffffff; font-size: 24px; cursor: pointer; box-shadow: 0 12px 28px rgba(15, 23, 42, 0.25); display: flex; align-items: center; justify-content: center; transition: transform 0.18s ease, box-shadow 0.18s ease; }',
      '.nw-launcher:hover { transform: translateY(-2px); box-shadow: 0 16px 32px rgba(15, 23, 42, 0.3); }',
      '.nw-panel { width: 380px; max-width: calc(100vw - 24px); height: 540px; max-height: calc(100vh - 96px); background: #ffffff; border: 1px solid #e2e8f0; border-radius: 18px; box-shadow: 0 24px 48px rgba(15, 23, 42, 0.22); display: flex; flex-direction: column; overflow: hidden; }',
      '.nw-header { background: ' + color + '; color: #ffffff; padding: 14px 16px; display: flex; align-items: center; justify-content: space-between; gap: 10px; }',
      '.nw-header-info { min-width: 0; }',
      '.nw-title { font-size: 14px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      '.nw-subtitle { font-size: 11px; opacity: 0.9; margin-top: 2px; }',
      '.nw-header-actions { display: flex; align-items: center; gap: 6px; }',
      '.nw-icon-btn { width: 28px; height: 28px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.28); background: rgba(255,255,255,0.14); color: #ffffff; font-size: 13px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }',
      '.nw-icon-btn:hover { background: rgba(255,255,255,0.25); }',
      '.nw-mode-banner { background: #fffbeb; color: #92400e; border-bottom: 1px solid #fde68a; padding: 8px 14px; font-size: 11px; font-weight: 600; }',
      '.nw-messages { flex: 1; overflow-y: auto; padding: 14px; background: #f8fafc; display: flex; flex-direction: column; gap: 10px; }',
      '.nw-msg { max-width: 85%; padding: 10px 12px; border-radius: 14px; font-size: 13px; line-height: 1.45; white-space: pre-wrap; word-break: break-word; }',
      '.nw-msg-contact { align-self: flex-end; background: ' + color + '; color: #ffffff; border-bottom-right-radius: 4px; }',
      '.nw-msg-bot { align-self: flex-start; background: #ffffff; color: #0f172a; border: 1px solid #e2e8f0; border-bottom-left-radius: 4px; }',
      '.nw-msg-human { align-self: flex-start; background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; border-bottom-left-radius: 4px; }',
      '.nw-msg-meta { font-size: 10px; opacity: 0.72; margin-top: 4px; display: block; }',
      '.nw-typing { align-self: flex-start; font-size: 12px; color: #64748b; background: #ffffff; border: 1px solid #e2e8f0; padding: 8px 12px; border-radius: 12px; }',
      '.nw-error-bar { background: #fef2f2; color: #991b1b; border-top: 1px solid #fecaca; padding: 8px 12px; font-size: 11px; display: flex; align-items: center; justify-content: space-between; gap: 8px; }',
      '.nw-retry-btn { border: 1px solid #fca5a5; background: #ffffff; color: #991b1b; border-radius: 6px; padding: 4px 8px; font-size: 11px; font-weight: 600; cursor: pointer; }',
      '.nw-composer { border-top: 1px solid #e2e8f0; padding: 10px 12px; background: #ffffff; display: flex; align-items: flex-end; gap: 8px; }',
      '.nw-input { flex: 1; resize: none; border: 1px solid #cbd5e1; border-radius: 10px; padding: 8px 10px; font-size: 13px; font-family: inherit; color: #0f172a; outline: none; max-height: 90px; }',
      '.nw-input:focus { border-color: ' + color + '; }',
      '.nw-send-btn { background: ' + color + '; color: #ffffff; border: none; border-radius: 10px; padding: 9px 14px; font-size: 12px; font-weight: 700; cursor: pointer; }',
      '.nw-send-btn:disabled { opacity: 0.55; cursor: not-allowed; }',
      '.nw-footer { background: #f8fafc; border-top: 1px solid #f1f5f9; padding: 6px 12px; display: flex; justify-content: space-between; font-size: 10px; color: #64748b; }',
      '@media (max-width: 640px) { .nw-panel { width: calc(100vw - 24px); height: 76vh; max-height: 76vh; } }'
    ].join('\n');
  }

  function renderMessages() {
    while (messagesEl.firstChild) {
      messagesEl.removeChild(messagesEl.firstChild);
    }

    if (state.config && state.config.welcomeMessage) {
      var welcomeWrap = document.createElement('div');
      welcomeWrap.className = 'nw-msg nw-msg-bot';
      var welcomeText = document.createElement('div');
      welcomeText.textContent = state.config.welcomeMessage;
      var welcomeMeta = document.createElement('span');
      welcomeMeta.className = 'nw-msg-meta';
      welcomeMeta.textContent = (state.companyName || 'Atendente') + ' · Boas-vindas';
      welcomeWrap.appendChild(welcomeText);
      welcomeWrap.appendChild(welcomeMeta);
      messagesEl.appendChild(welcomeWrap);
    }

    for (var i = 0; i < state.messages.length; i++) {
      var m = state.messages[i];
      var bubble = document.createElement('div');
      if (m.senderType === 'contact') {
        bubble.className = 'nw-msg nw-msg-contact';
      } else if (m.senderType === 'human_agent') {
        bubble.className = 'nw-msg nw-msg-human';
      } else {
        bubble.className = 'nw-msg nw-msg-bot';
      }

      var textNode = document.createElement('div');
      textNode.textContent = m.content;
      var metaNode = document.createElement('span');
      metaNode.className = 'nw-msg-meta';
      var who =
        m.senderType === 'contact'
          ? 'Você'
          : m.senderType === 'human_agent'
          ? 'Atendente Humano'
          : 'Atendente IA';
      metaNode.textContent = who + ' · ' + formatTime(m.createdAt);

      bubble.appendChild(textNode);
      bubble.appendChild(metaNode);
      messagesEl.appendChild(bubble);
    }

    if (state.isSending) {
      var typing = document.createElement('div');
      typing.className = 'nw-typing';
      typing.textContent =
        state.attendanceMode === 'human'
          ? 'Enviando sua mensagem para o atendente...'
          : 'Digitando resposta...';
      messagesEl.appendChild(typing);
    }

    if (state.attendanceMode === 'human') {
      modeBannerEl.style.display = 'block';
      modeBannerEl.textContent =
        'Atendimento humano ativo: a IA está pausada e nossa equipe responderá por aqui.';
    } else if (state.attendanceMode === 'closed') {
      modeBannerEl.style.display = 'block';
      modeBannerEl.textContent = 'Esta conversa foi encerrada. Clique em ↻ para iniciar uma nova.';
    } else {
      modeBannerEl.style.display = 'none';
    }

    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function renderError() {
    while (errorBarEl.firstChild) {
      errorBarEl.removeChild(errorBarEl.firstChild);
    }
    if (!state.errorText) {
      errorBarEl.style.display = 'none';
      return;
    }
    errorBarEl.style.display = 'flex';
    var msgSpan = document.createElement('span');
    msgSpan.textContent = state.errorText;
    errorBarEl.appendChild(msgSpan);

    if (state.lastFailedMessage) {
      var retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'nw-retry-btn';
      retryBtn.textContent = 'Tentar novamente';
      retryBtn.addEventListener('click', function () {
        var msg = state.lastFailedMessage;
        state.lastFailedMessage = '';
        state.errorText = '';
        renderError();
        sendVisitorMessage(msg);
      });
      errorBarEl.appendChild(retryBtn);
    }
  }

  function updatePanelVisibility() {
    panelEl.style.display = state.isOpen ? 'flex' : 'none';
    launcherBtn.textContent = state.isOpen ? '✕' : '💬';
    if (state.isOpen) {
      startPolling();
      setTimeout(function () { inputEl.focus(); }, 60);
    } else {
      stopPolling();
    }
  }

  function ensureSession() {
    return fetch(apiBase + '/api/widget/' + encodeURIComponent(widgetId) + '/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitorToken: state.visitorToken || undefined })
    })
      .then(function (res) {
        return res.json().then(function (data) {
          if (!res.ok) throw new Error(data.error || 'Falha ao iniciar atendimento.');
          return data;
        });
      })
      .then(function (data) {
        state.visitorToken = data.visitorToken || '';
        state.conversationId = data.conversationId || '';
        state.attendanceMode = data.attendanceMode || 'bot';
        state.messages = Array.isArray(data.messages) ? data.messages : [];
        saveStoredSession();
        renderMessages();
      });
  }

  function refreshHistory() {
    if (!state.visitorToken) return Promise.resolve();
    return fetch(apiBase + '/api/widget/' + encodeURIComponent(widgetId) + '/messages', {
      method: 'GET',
      headers: { 'X-Visitor-Token': state.visitorToken }
    })
      .then(function (res) {
        if (!res.ok) return null;
        return res.json();
      })
      .then(function (data) {
        if (!data) return;
        var changed =
          data.attendanceMode !== state.attendanceMode ||
          (Array.isArray(data.messages) && data.messages.length !== state.messages.length);
        if (changed) {
          state.attendanceMode = data.attendanceMode || state.attendanceMode;
          state.messages = Array.isArray(data.messages) ? data.messages : state.messages;
          renderMessages();
        }
      })
      .catch(function () {});
  }

  function startPolling() {
    stopPolling();
    state.pollTimer = window.setInterval(function () {
      if (state.isOpen && state.visitorToken && !state.isSending) {
        refreshHistory();
      }
    }, 4500);
  }

  function stopPolling() {
    if (state.pollTimer) {
      window.clearInterval(state.pollTimer);
      state.pollTimer = null;
    }
  }

  function sendVisitorMessage(text) {
    var clean = (text || '').trim();
    if (!clean || state.isSending) return;
    if (clean.length > MAX_MSG_CHARS) {
      state.errorText = 'Mensagem excede ' + MAX_MSG_CHARS + ' caracteres.';
      renderError();
      return;
    }

    state.errorText = '';
    state.lastFailedMessage = '';
    state.isSending = true;
    sendBtn.disabled = true;
    renderError();

    var optimistic = {
      id: 'tmp-' + Date.now(),
      senderType: 'contact',
      content: clean,
      createdAt: new Date().toISOString()
    };
    state.messages = state.messages.concat([optimistic]);
    renderMessages();

    var sessionReady = state.visitorToken ? Promise.resolve() : ensureSession();
    sessionReady
      .then(function () {
        return fetch(apiBase + '/api/widget/' + encodeURIComponent(widgetId) + '/messages', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Visitor-Token': state.visitorToken
          },
          body: JSON.stringify({
            content: clean,
            visitorToken: state.visitorToken
          })
        });
      })
      .then(function (res) {
        return res.json().then(function (data) {
          if (!res.ok) throw new Error(data.error || 'Erro ao enviar mensagem.');
          return data;
        });
      })
      .then(function (data) {
        if (data.visitorToken) {
          state.visitorToken = data.visitorToken;
          state.conversationId = data.conversationId || state.conversationId;
          saveStoredSession();
        }
        state.attendanceMode = data.attendanceMode || state.attendanceMode;
        if (Array.isArray(data.messages)) {
          state.messages = data.messages;
        }
      })
      .catch(function (err) {
        state.messages = state.messages.filter(function (m) { return m.id !== optimistic.id; });
        state.errorText = (err && err.message) || 'Falha de conexão ao enviar mensagem.';
        state.lastFailedMessage = clean;
      })
      .finally(function () {
        state.isSending = false;
        sendBtn.disabled = false;
        renderMessages();
        renderError();
      });
  }

  launcherBtn.addEventListener('click', function () {
    state.isOpen = !state.isOpen;
    updatePanelVisibility();
    if (state.isOpen && !state.messages.length && state.visitorToken) {
      refreshHistory();
    } else if (state.isOpen && !state.visitorToken) {
      ensureSession().catch(function () {});
    }
  });

  closeBtn.addEventListener('click', function () {
    state.isOpen = false;
    updatePanelVisibility();
  });

  resetBtn.addEventListener('click', function () {
    state.visitorToken = '';
    state.conversationId = '';
    state.messages = [];
    state.attendanceMode = 'bot';
    state.errorText = '';
    saveStoredSession();
    ensureSession().catch(function () { renderMessages(); });
  });

  inputEl.addEventListener('input', function () {
    charCountEl.textContent = inputEl.value.length + '/' + MAX_MSG_CHARS;
  });

  inputEl.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      var val = inputEl.value;
      if (val.trim() && !state.isSending) {
        inputEl.value = '';
        charCountEl.textContent = '0/' + MAX_MSG_CHARS;
        sendVisitorMessage(val);
      }
    }
  });

  formEl.addEventListener('submit', function (e) {
    e.preventDefault();
    var val = inputEl.value;
    if (val.trim() && !state.isSending) {
      inputEl.value = '';
      charCountEl.textContent = '0/' + MAX_MSG_CHARS;
      sendVisitorMessage(val);
    }
  });

  // Bootstrap public widget configuration from server
  fetch(apiBase + '/api/widget/' + encodeURIComponent(widgetId) + '/config', {
    method: 'GET'
  })
    .then(function (res) {
      if (!res.ok) throw new Error('Widget indisponível ou domínio não autorizado.');
      return res.json();
    })
    .then(function (data) {
      state.config = data.config || {};
      state.companyName = data.companyName || 'Atendimento';
      applyStyles(state.config.primaryColor, state.config.position);
      titleEl.textContent = state.config.title || state.companyName;
      subtitleEl.textContent = state.config.subtitle || 'Atendente Inteligente';
      inputEl.placeholder = state.config.placeholder || 'Digite sua dúvida aqui...';
      launcherBtn.style.display = 'flex';
      renderMessages();
      if (state.visitorToken) {
        refreshHistory();
      }
    })
    .catch(function () {
      // Domain unauthorized or widget disabled: keep widget hidden without affecting host website
      launcherBtn.style.display = 'none';
    });
})();
`;
}

export function buildStandaloneWidgetTestHtml(rawWidgetId: string): string {
  const safeWidgetId = /^nw_(test_)?[a-zA-Z0-9_-]{8,64}$/.test(rawWidgetId.trim())
    ? rawWidgetId.trim()
    : '';

  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Site de Demonstração — Widget Nech Flow</title>
    <style>
      body {
        margin: 0;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        background: linear-gradient(135deg, #f8fafc 0%, #eef2ff 100%);
        color: #0f172a;
        min-height: 100vh;
      }
      .shell {
        max-width: 820px;
        margin: 0 auto;
        padding: 48px 20px 100px;
      }
      .badge {
        display: inline-block;
        padding: 6px 12px;
        border-radius: 999px;
        background: #e0e7ff;
        color: #3730a3;
        font-size: 12px;
        font-weight: 700;
        margin-bottom: 16px;
      }
      .card {
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 16px;
        padding: 28px;
        box-shadow: 0 10px 25px rgba(15, 23, 42, 0.06);
      }
      h1 { margin: 0 0 10px; font-size: 26px; }
      p { color: #475569; line-height: 1.6; }
      .meta {
        margin-top: 20px;
        padding: 14px;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        font-size: 13px;
        color: #334155;
      }
      code {
        background: #e2e8f0;
        padding: 2px 6px;
        border-radius: 4px;
        font-size: 12px;
      }
    </style>
  </head>
  <body>
    <main class="shell">
      <span class="badge">Página Independente de Teste · Widget Nech Flow</span>
      <section class="card">
        <h1>Simulação de Site Externo do Cliente</h1>
        <p>
          Esta página é totalmente independente do painel administrativo da Nech Flow. Ela carrega apenas o código
          público de instalação do widget no canto inferior da tela.
        </p>
        <div class="meta">
          ${
            safeWidgetId
              ? `Widget carregado: <code>${safeWidgetId}</code>. Clique no botão flutuante para iniciar uma conversa como visitante e acompanhe simultaneamente na aba <strong>Inbox &amp; Atendimento</strong>.`
              : `Nenhum identificador de widget válido informado na URL (parâmetro <code>?widgetId=nw_...</code>).`
          }
        </div>
      </section>
    </main>
    ${
      safeWidgetId
        ? `<script src="/widget.js" data-nech-widget="${safeWidgetId}" async></script>`
        : ''
    }
  </body>
</html>`;
}
