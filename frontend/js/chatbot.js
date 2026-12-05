/**
 * Widget flutuante do Assistente Virtual HalfWay.
 * Conecta-se ao servidor Python (Flask) ou responde em Modo Demonstração.
 */
(function (global) {
  'use strict';

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatMarkdownBold(text) {
    const safe = escapeHtml(text);
    return safe
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\n/g, '<br>');
  }

  function createChatbotController(callbacks) {
    const fab = document.getElementById('chatbot-fab');
    const win = document.getElementById('chatbot-window');
    const closeBtn = document.getElementById('chatbot-close');
    const messagesEl = document.getElementById('chatbot-messages');
    const quickEl = document.getElementById('chatbot-quick');
    const form = document.getElementById('chatbot-form');
    const input = document.getElementById('chatbot-input');
    const sendBtn = document.getElementById('chatbot-send');

    let isOpen = false;
    let sending = false;
    let context = { autenticado: false };
    let messages = [];
    let quickReplies = [];
    let lastFilledEmail = '';

    function getInitialMessage(ctx) {
      if (ctx.autenticado) {
        const nome = ctx.empresa_razao_social ? `, **${ctx.empresa_razao_social}**` : '';
        return {
          sender: 'bot',
          text:
            `Olá${nome}! Sou o assistente virtual em Python do **HalfWay**.\n\n` +
            'Posso listar suas vagas, publicar uma nova vaga passo a passo, encerrar/reabrir vagas ou gerar um resumo do banco.',
        };
      }
      return {
        sender: 'bot',
        text:
          'Olá! Sou o assistente virtual em Python do **HalfWay**. Vou te guiar no cadastro da sua empresa ou consultar vagas abertas.\n\n' +
          '1️⃣ Qual é a **Razão Social** da sua empresa?',
      };
    }

    function getDefaultQuickReplies(autenticado) {
      return autenticado
        ? ['Minhas vagas', 'Criar vaga', 'Resumo', 'Ajuda']
        : ['Cadastrar empresa', 'Vagas abertas', 'Quais dados?', 'É gratuito?'];
    }

    function render() {
      messagesEl.innerHTML = messages
        .map(
          (m) => `
          <div class="chat-row ${m.sender}">
            <div class="chat-bubble">${formatMarkdownBold(m.text)}</div>
          </div>`
        )
        .join('');

      if (sending) {
        messagesEl.innerHTML += `
          <div class="chat-row bot">
            <div class="chat-bubble" style="color: var(--text-muted);">Digitando...</div>
          </div>`;
      }

      messagesEl.scrollTop = messagesEl.scrollHeight;

      quickEl.innerHTML = quickReplies
        .map(
          (label) =>
            `<button type="button" class="quick-pill" data-quick="${escapeHtml(label)}" ${
              sending ? 'disabled' : ''
            }>${escapeHtml(label)}</button>`
        )
        .join('');

      input.disabled = sending;
      sendBtn.disabled = sending || !input.value.trim();
    }

    function setOpen(next) {
      isOpen = Boolean(next);
      win.classList.toggle('hidden', !isOpen);
      if (isOpen) {
        render();
        input.focus();
      }
    }

    function setContext(nextCtx) {
      const changed =
        Boolean(nextCtx.autenticado) !== Boolean(context.autenticado) ||
        nextCtx.empresa_razao_social !== context.empresa_razao_social;
      context = { ...nextCtx };
      if (changed || messages.length === 0) {
        messages = [getInitialMessage(context)];
        quickReplies = getDefaultQuickReplies(Boolean(context.autenticado));
        render();
      }
    }

    async function sendText(texto) {
      const clean = String(texto || '').trim();
      if (!clean || sending) return;

      messages.push({ sender: 'usuario', text: clean });
      input.value = '';
      sending = true;
      render();

      try {
        let data;
        if (callbacks.isDemoMode && callbacks.isDemoMode()) {
          data = global.Halfway.demo.replyChatbot(clean, Boolean(context.autenticado));
        } else {
          data = await global.Halfway.api.enviarMensagemChatbot(clean, context);
        }

        messages.push({ sender: 'bot', text: data.resposta });

        if (data.sugestoes && data.sugestoes.length > 0) {
          quickReplies = data.sugestoes;
        }

        if (data.preencherFormulario && callbacks.onFillForm) {
          lastFilledEmail = data.preencherFormulario.email || '';
          callbacks.onFillForm(data.preencherFormulario);
        }

        if (data.cadastroConcluido && callbacks.onRegistrationComplete) {
          callbacks.onRegistrationComplete(lastFilledEmail);
        }

        if (data.vagasAtualizadas && callbacks.onVagasUpdated) {
          await callbacks.onVagasUpdated();
        }
      } catch (err) {
        const msg =
          err instanceof Error && err.message
            ? `Não foi possível falar com o chatbot Python: ${err.message}\nVerifique se python chatbot/app.py está rodando.`
            : 'Erro ao conectar com o servidor Python do chatbot.';
        messages.push({ sender: 'bot', text: msg });
      } finally {
        sending = false;
        render();
        input.focus();
      }
    }

    fab.addEventListener('click', () => setOpen(!isOpen));
    closeBtn.addEventListener('click', () => setOpen(false));

    quickEl.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-quick]');
      if (btn) void sendText(btn.getAttribute('data-quick'));
    });

    input.addEventListener('input', () => {
      sendBtn.disabled = sending || !input.value.trim();
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      void sendText(input.value);
    });

    setContext({ autenticado: false });

    return {
      setContext,
      open: () => setOpen(true),
      close: () => setOpen(false),
    };
  }

  global.Halfway = global.Halfway || {};
  global.Halfway.createChatbot = createChatbotController;
})(window);
