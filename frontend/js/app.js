/**
 * Controlador principal da interface Halfway (JavaScript puro).
 * Gerencia estado da sessão, navegação entre telas, vagas, empresas,
 * configurações, modais, toasts e integração com o Assistente Virtual.
 */
(function (global) {
  'use strict';

  const SESSION_META_KEY = 'halfway_session_meta';
  const api = global.Halfway.api;
  const demo = global.Halfway.demo;
  const cfg = global.Halfway.config;

  const state = {
    demoMode: false,
    authMode: 'login', // 'login' | 'register'
    page: 'visualizar-vagas',
    settingsTab: 'sessao',
    user: null,
    backendError: null,
    vagas: [],
    vagasLoading: false,
    empresas: [],
    empresasLoading: false,
    empresasAvailable: true,
    empresasError: null,
    chatbotHealth: null,
    novaVagaModelo: 'Presencial',
    deletingVagaId: null,
    deletingEmpresaId: null,
  };

  let chatbot = null;

  /* =========================================================================
     Utilitários
     ========================================================================= */
  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatSalario(salario) {
    if (salario === null || salario === undefined || !Number.isFinite(salario)) {
      return 'A combinar';
    }
    return salario.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  function statusBadgeClass(status) {
    return status === 'Aberta' ? 'badge-green' : 'badge-neutral';
  }

  function modeloBadgeClass(modelo) {
    if (modelo === 'Remoto') return 'badge-blue';
    if (modelo === 'Híbrido') return 'badge-amber';
    return 'badge-neutral';
  }

  function readSessionMeta() {
    try {
      const raw = sessionStorage.getItem(SESSION_META_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveSessionMeta(meta) {
    try {
      sessionStorage.setItem(SESSION_META_KEY, JSON.stringify(meta));
    } catch {
      // ignora
    }
  }

  function clearSessionMeta() {
    try {
      sessionStorage.removeItem(SESSION_META_KEY);
    } catch {
      // ignora
    }
  }

  function pushToast(text) {
    const host = $('toast-host');
    const item = document.createElement('div');
    item.className = 'toast-item';
    item.innerHTML = `<span>${escapeHtml(text)}</span><button type="button" class="toast-close" aria-label="Fechar">✕</button>`;
    const remove = () => {
      if (item.parentNode) item.parentNode.removeChild(item);
    };
    item.querySelector('.toast-close').addEventListener('click', remove);
    host.appendChild(item);
    setTimeout(remove, 4000);
  }

  /* =========================================================================
     Modais e Menus
     ========================================================================= */
  function openModal(id) {
    $(id).classList.remove('hidden');
  }

  function closeModal(id) {
    $(id).classList.add('hidden');
  }

  function setDrawerOpen(open) {
    $('mobile-drawer-backdrop').classList.toggle('hidden', !open);
    $('mobile-drawer').classList.toggle('hidden', !open);
  }

  function setAvatarDropdownOpen(open) {
    $('avatar-dropdown').classList.toggle('hidden', !open);
    $('avatar-trigger').setAttribute('aria-expanded', String(open));
  }

  /* =========================================================================
     Renderização Geral e Navegação
     ========================================================================= */
  function syncChatbotContext() {
    if (!chatbot) return;
    if (state.user) {
      chatbot.setContext({
        autenticado: true,
        empresa_email: state.user.email,
        empresa_razao_social: state.user.razao_social,
      });
    } else {
      chatbot.setContext({ autenticado: false });
    }
  }

  function renderScreen() {
    $('loading-screen').classList.add('hidden');

    if (!state.user) {
      $('auth-screen').classList.remove('hidden');
      $('app-shell').classList.add('hidden');
      renderAuthAlerts();
      syncChatbotContext();
      return;
    }

    $('auth-screen').classList.add('hidden');
    $('app-shell').classList.remove('hidden');
    $('demo-badge-nav').classList.toggle('hidden', !state.demoMode);

    renderNavbar();
    renderCurrentView();
    syncChatbotContext();
  }

  function renderAuthAlerts() {
    const backendBox = $('auth-backend-alert');
    const demoBox = $('demo-entry-box');
    if (state.backendError) {
      $('auth-backend-alert-msg').textContent = state.backendError;
      backendBox.classList.remove('hidden');
      demoBox.classList.remove('hidden');
    } else {
      backendBox.classList.add('hidden');
      demoBox.classList.add('hidden');
    }
  }

  function showAuthMessage(type, message) {
    const errEl = $('auth-error');
    const okEl = $('auth-success');
    errEl.classList.add('hidden');
    okEl.classList.add('hidden');
    if (!message) return;
    if (type === 'error') {
      errEl.textContent = message;
      errEl.classList.remove('hidden');
    } else {
      okEl.textContent = message;
      okEl.classList.remove('hidden');
    }
  }

  function switchAuthMode(mode) {
    state.authMode = mode;
    showAuthMessage(null, '');
    const isLogin = mode === 'login';
    $('tab-login').classList.toggle('active', isLogin);
    $('tab-login').setAttribute('aria-selected', String(isLogin));
    $('tab-register').classList.toggle('active', !isLogin);
    $('tab-register').setAttribute('aria-selected', String(!isLogin));

    $('form-login').classList.toggle('hidden', !isLogin);
    $('form-register').classList.toggle('hidden', isLogin);

    $('auth-title').textContent = isLogin ? 'Acesso Empresarial' : 'Cadastro de Empresa';
    $('auth-subtitle').textContent = isLogin
      ? 'Entre com as credenciais da sua empresa para gerenciar vagas.'
      : 'Preencha os dados abaixo ou use o Assistente Virtual no canto inferior direito.';
  }

  function renderNavbar() {
    const displayName = (state.user && state.user.razao_social) || 'Empresa';
    const email = (state.user && state.user.email) || '';
    const initials = displayName.slice(0, 2).toUpperCase();

    $('nav-avatar-initials').textContent = initials;
    $('nav-avatar-name').textContent = displayName;
    $('dropdown-company-name').textContent = displayName;
    $('dropdown-company-email').textContent = email;
    $('drawer-company-name').textContent = displayName;
    $('drawer-company-email').textContent = email;

    document.querySelectorAll('[data-nav]').forEach((el) => {
      const target = el.getAttribute('data-nav');
      if (
        el.classList.contains('nav-link') ||
        el.classList.contains('subnav-tab') ||
        el.classList.contains('mobile-bottom-btn')
      ) {
        el.classList.toggle('active', target === state.page);
      }
    });
  }

  function navigateTo(page) {
    state.page = page;
    setDrawerOpen(false);
    setAvatarDropdownOpen(false);
    renderNavbar();
    renderCurrentView();

    if (page === 'sua-empresa' && !state.demoMode) {
      void refreshEmpresas();
    }
    if (page === 'configuracoes') {
      void loadChatbotHealth();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderCurrentView() {
    const views = ['visualizar-vagas', 'criar-vaga', 'sua-empresa', 'quem-somos', 'configuracoes'];
    views.forEach((v) => {
      const el = $(`view-${v}`);
      if (el) el.classList.toggle('hidden', v !== state.page);
    });

    if (state.page === 'visualizar-vagas') renderVagas();
    if (state.page === 'sua-empresa') renderEmpresas();
    if (state.page === 'configuracoes') renderConfiguracoes();
  }

  /* =========================================================================
     VIEW: Visualizar Vagas
     ========================================================================= */
  function renderVagas() {
    const abertas = state.vagas.filter((v) => v.status === 'Aberta').length;
    const encerradas = state.vagas.filter((v) => v.status === 'Encerrada').length;
    $('metric-abertas').textContent = String(abertas);
    $('metric-encerradas').textContent = String(encerradas);
    $('metric-total').textContent = String(state.vagas.length);

    const busca = $('filter-busca').value.trim().toLowerCase();
    const modelo = $('filter-modelo').value;
    const status = $('filter-status').value;

    const filtered = state.vagas.filter((v) => {
      if (modelo !== 'Todos' && v.modelo !== modelo) return false;
      if (status !== 'Todos' && v.status !== status) return false;
      if (!busca) return true;
      return (
        v.titulo.toLowerCase().includes(busca) ||
        (v.descricao || '').toLowerCase().includes(busca) ||
        v.modelo.toLowerCase().includes(busca)
      );
    });

    const listEl = $('vagas-list');
    if (filtered.length === 0) {
      const hasAny = state.vagas.length > 0;
      listEl.innerHTML = `
        <div class="card empty-state">
          <div class="empty-state-icon" style="font-size: 2rem;">💼</div>
          <h3>${hasAny ? 'Nenhuma vaga encontrada com esses filtros' : 'Nenhuma vaga cadastrada até o momento'}</h3>
          <p>${
            hasAny
              ? 'Tente limpar a busca ou alterar os filtros selecionados.'
              : 'Crie sua primeira vaga para publicar no banco de dados.'
          }</p>
          ${
            hasAny
              ? ''
              : '<button type="button" class="btn btn-primary" data-nav="criar-vaga">+ Criar Nova Vaga</button>'
          }
        </div>`;
      return;
    }

    listEl.innerHTML = filtered
      .map((v) => {
        const isOpen = v.status === 'Aberta';
        return `
        <article class="card card-hover" data-vaga-id="${v.id}">
          <div class="vaga-card-inner">
            <div class="vaga-info">
              <div class="vaga-title-row">
                <h3>${escapeHtml(v.titulo)}</h3>
                <span class="badge ${statusBadgeClass(v.status)}">${escapeHtml(v.status)}</span>
                <span class="vaga-id">#${v.id}</span>
              </div>
              <div class="vaga-badges">
                <span class="badge ${modeloBadgeClass(v.modelo)}">${escapeHtml(v.modelo)}</span>
                <span class="badge badge-neutral">${escapeHtml(formatSalario(v.salario))}</span>
              </div>
              ${v.descricao ? `<p class="vaga-desc">${escapeHtml(v.descricao)}</p>` : ''}
            </div>
            <div class="vaga-actions">
              <button
                type="button"
                class="status-switch ${isOpen ? 'is-open' : ''}"
                data-action="toggle-vaga"
                data-id="${v.id}"
                title="${isOpen ? 'Encerrar vaga' : 'Reabrir vaga'}"
                aria-label="${isOpen ? 'Encerrar vaga' : 'Reabrir vaga'}"
              >
                <span class="status-switch-thumb"></span>
              </button>
              <button type="button" class="btn btn-outline btn-sm" data-action="edit-vaga" data-id="${v.id}">
                ✎ Editar
              </button>
              <button type="button" class="btn btn-danger btn-sm" data-action="delete-vaga" data-id="${v.id}">
                🗑 Excluir
              </button>
            </div>
          </div>
        </article>`;
      })
      .join('');
  }

  /* =========================================================================
     VIEW: Empresas
     ========================================================================= */
  function renderEmpresas() {
    const razao = (state.user && state.user.razao_social) || 'Empresa';
    $('banner-company-initials').textContent = razao.slice(0, 2).toUpperCase();
    $('banner-company-name').textContent = razao;

    const metaParts = [];
    if (state.user && state.user.email) metaParts.push(`<span>✉ ${escapeHtml(state.user.email)}</span>`);
    if (state.user && state.user.cnpj) metaParts.push(`<span>📄 ${escapeHtml(state.user.cnpj)}</span>`);
    if (state.user && state.user.telefone) metaParts.push(`<span>📞 ${escapeHtml(state.user.telefone)}</span>`);
    $('banner-company-meta').innerHTML = metaParts.join('');

    const errBox = $('empresas-error-alert');
    const tableCard = $('empresas-table-card');

    if (!state.empresasAvailable) {
      errBox.classList.remove('hidden');
      $('empresas-error-detail').textContent = state.empresasError || '';
      tableCard.classList.add('hidden');
      return;
    }

    errBox.classList.add('hidden');
    tableCard.classList.remove('hidden');
    $('empresas-count-title').textContent = `Empresas Cadastradas (${state.empresas.length})`;

    const container = $('empresas-table-container');
    if (state.empresas.length === 0) {
      container.innerHTML = `<div class="empty-state"><p>${
        state.empresasLoading ? 'Carregando empresas...' : 'Nenhuma empresa retornada pelo backend.'
      }</p></div>`;
      return;
    }

    container.innerHTML = `
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Razão Social</th>
              <th>CNPJ</th>
              <th>E-mail</th>
              <th>Telefone</th>
              <th style="text-align: right;">Ações</th>
            </tr>
          </thead>
          <tbody>
            ${state.empresas
              .map(
                (emp) => `
              <tr>
                <td class="tabular-nums">#${emp.id}</td>
                <td class="cell-strong">${escapeHtml(emp.razao_social)}</td>
                <td>${escapeHtml(emp.cnpj)}</td>
                <td>${escapeHtml(emp.email)}</td>
                <td>${escapeHtml(emp.telefone || '—')}</td>
                <td>
                  <div class="table-actions">
                    <button type="button" class="btn btn-outline btn-sm" data-action="edit-empresa" data-id="${emp.id}">
                      ✎ Editar
                    </button>
                    <button type="button" class="btn btn-danger btn-sm" data-action="delete-empresa" data-id="${emp.id}">
                      🗑 Excluir
                    </button>
                  </div>
                </td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>`;
  }

  /* =========================================================================
     VIEW: Configurações
     ========================================================================= */
  function renderConfiguracoes() {
    const u = state.user || {};
    $('cfg-razao').textContent = u.razao_social || '—';
    $('cfg-email').textContent = u.email || '—';
    $('cfg-cnpj').textContent = u.cnpj || 'Não carregado na sessão';
    $('cfg-telefone').textContent = u.telefone || 'Não informado';
    $('cfg-vagas-count').textContent = String(state.vagas.length);

    const bases = cfg.load();
    $('cfg-api-base').value = bases.apiBase;
    $('cfg-chatbot-base').value = bases.chatbotBase;

    const badge = $('cfg-connection-badge');
    if (state.demoMode) {
      badge.className = 'badge badge-amber';
      badge.textContent = 'Modo Demonstração';
    } else if (state.backendError) {
      badge.className = 'badge badge-red';
      badge.textContent = 'Erro de conexão';
    } else {
      badge.className = 'badge badge-green';
      badge.textContent = 'Conectado';
    }

    const health = state.chatbotHealth;
    const phpOk = !state.demoMode && !state.backendError;
    const endpoints = [
      { path: `${bases.apiBase}/index.php`, desc: 'Autenticação de empresa (POST email, senha)', ok: phpOk },
      { path: `${bases.apiBase}/cadastro.php`, desc: 'Cadastro de empresa (POST razao_social, cnpj, email, telefone, senha)', ok: phpOk },
      { path: `${bases.apiBase}/vagas.php`, desc: 'CRUD de vagas da empresa logada (GET / POST / ?excluir=ID)', ok: phpOk },
      { path: `${bases.apiBase}/empresas.php`, desc: 'CRUD de empresas cadastradas (GET / POST / ?excluir=ID)', ok: phpOk && state.empresasAvailable },
      { path: `${bases.apiBase}/logout.php`, desc: 'Encerramento da sessão PHP', ok: phpOk },
      { path: `${bases.chatbotBase}/chat`, desc: 'Assistente virtual em Python (Flask + MySQL pi_vagas)', ok: Boolean(health && health.ok) },
      {
        path: `${bases.chatbotBase}/health (MySQL)`,
        desc:
          health && health.database
            ? `${health.database.host}:${health.database.port}/${health.database.name}`
            : 'Conexão MySQL / phpMyAdmin do chatbot Python',
        ok: Boolean(health && health.database && health.database.connected),
      },
    ];

    $('cfg-endpoints-list').innerHTML = endpoints
      .map(
        (ep) => `
        <div class="endpoint-row">
          <div>
            <div class="endpoint-path">${escapeHtml(ep.path)}</div>
            <div class="endpoint-desc">${escapeHtml(ep.desc)}</div>
          </div>
          <span class="badge ${ep.ok ? 'badge-green' : 'badge-amber'}">
            ${ep.ok ? 'Ativo' : 'Indisponível'}
          </span>
        </div>`
      )
      .join('');
  }

  function switchSettingsTab(tab) {
    state.settingsTab = tab;
    document.querySelectorAll('[data-settings-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-settings-tab') === tab);
    });
    $('settings-panel-sessao').classList.toggle('hidden', tab !== 'sessao');
    $('settings-panel-conexao').classList.toggle('hidden', tab !== 'conexao');
  }

  /* =========================================================================
     Operações de Dados (Backend PHP ou Modo Demo)
     ========================================================================= */
  function syncUserWithEmpresas(razaoSocial, list, fallbackMeta) {
    const meta = fallbackMeta || readSessionMeta();
    const matched =
      list.find((e) => meta.email && e.email.toLowerCase() === meta.email.toLowerCase()) ||
      list.find((e) => e.razao_social.toLowerCase() === razaoSocial.toLowerCase());

    state.user = {
      id: matched ? matched.id : undefined,
      razao_social: (matched && matched.razao_social) || razaoSocial,
      email: (matched && matched.email) || meta.email || '',
      cnpj: (matched && matched.cnpj) || meta.cnpj,
      telefone: (matched && matched.telefone) || meta.telefone,
    };
  }

  async function refreshVagas() {
    if (state.demoMode) {
      const data = demo.load();
      state.vagas = data.vagas;
      renderVagas();
      return;
    }

    state.vagasLoading = true;
    try {
      const res = await api.fetchSessionAndVagas();
      if (res.error) {
        state.backendError = res.error;
        return;
      }
      state.backendError = null;
      if (!res.authenticated) {
        state.user = null;
        state.vagas = [];
        renderScreen();
        return;
      }
      state.vagas = res.vagas;
      const meta = readSessionMeta();
      state.user = {
        ...(state.user || {}),
        razao_social: res.razaoSocial || (state.user && state.user.razao_social) || 'Empresa',
        email: (state.user && state.user.email) || meta.email || '',
      };
      renderCurrentView();
    } catch (err) {
      state.backendError = api.formatNetworkError(err);
      pushToast(state.backendError);
    } finally {
      state.vagasLoading = false;
    }
  }

  async function refreshEmpresas() {
    if (state.demoMode) {
      const data = demo.load();
      state.empresas = data.empresas;
      state.empresasAvailable = true;
      state.empresasError = null;
      renderEmpresas();
      return;
    }

    state.empresasLoading = true;
    try {
      const res = await api.fetchEmpresas();
      state.empresasAvailable = res.available;
      state.empresasError = res.error || null;
      if (res.available && res.authenticated) {
        state.empresas = res.empresas;
        if (state.user) {
          syncUserWithEmpresas(state.user.razao_social, res.empresas);
          renderNavbar();
        }
      }
    } catch (err) {
      state.empresasAvailable = false;
      state.empresasError = api.formatNetworkError(err);
    } finally {
      state.empresasLoading = false;
      if (state.page === 'sua-empresa') renderEmpresas();
    }
  }

  async function loadChatbotHealth() {
    state.chatbotHealth = await api.verificarSaudeChatbot();
    if (state.page === 'configuracoes') renderConfiguracoes();
  }

  async function handleSaveVaga(payload) {
    if (state.demoMode) {
      const data = demo.load();
      if (payload.id) {
        data.vagas = data.vagas.map((v) => (v.id === payload.id ? { ...v, ...payload } : v));
      } else {
        const nextId = data.vagas.reduce((m, v) => Math.max(m, v.id), 100) + 1;
        data.vagas.unshift({ ...payload, id: nextId });
      }
      demo.save(data);
      state.vagas = data.vagas;
      pushToast(payload.id ? 'Vaga atualizada com sucesso!' : 'Vaga publicada com sucesso!');
      return { ok: true };
    }

    try {
      const res = await api.salvarVaga(payload);
      if (!res.ok) return { ok: false, error: res.error };
      state.vagas = res.vagas;
      pushToast(payload.id ? 'Vaga atualizada com sucesso!' : 'Vaga publicada com sucesso!');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: api.formatNetworkError(err) };
    }
  }

  async function handleDeleteVaga(id) {
    if (state.demoMode) {
      const data = demo.load();
      data.vagas = data.vagas.filter((v) => v.id !== id);
      demo.save(data);
      state.vagas = data.vagas;
      pushToast('Vaga excluída com sucesso.');
      return { ok: true };
    }

    try {
      const res = await api.excluirVaga(id);
      if (!res.ok) return { ok: false, error: res.error };
      state.vagas = res.vagas;
      pushToast('Vaga excluída com sucesso.');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: api.formatNetworkError(err) };
    }
  }

  async function handleUpdateEmpresa(empresa) {
    if (state.demoMode) {
      const data = demo.load();
      data.empresas = data.empresas.map((e) => (e.id === empresa.id ? { ...empresa } : e));
      if (data.user.id === empresa.id) data.user = { ...empresa };
      demo.save(data);
      state.empresas = data.empresas;
      if (state.user && state.user.id === empresa.id) state.user = { ...empresa };
      pushToast('Dados da empresa atualizados com sucesso!');
      return { ok: true };
    }

    try {
      const res = await api.atualizarEmpresa(empresa);
      if (!res.ok) return { ok: false, error: res.error };
      if (res.empresas) {
        state.empresas = res.empresas;
        if (
          state.user &&
          (state.user.id === empresa.id ||
            state.user.email.toLowerCase() === empresa.email.toLowerCase())
        ) {
          saveSessionMeta({
            email: empresa.email,
            cnpj: empresa.cnpj,
            telefone: empresa.telefone,
          });
          state.user = { ...empresa };
        }
      }
      pushToast('Dados da empresa atualizados com sucesso!');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: api.formatNetworkError(err) };
    }
  }

  async function handleDeleteEmpresa(id) {
    if (state.demoMode) {
      const data = demo.load();
      data.empresas = data.empresas.filter((e) => e.id !== id);
      demo.save(data);
      state.empresas = data.empresas;
      if (state.user && state.user.id === id) {
        await handleLogout();
        return { ok: true };
      }
      pushToast('Empresa excluída com sucesso.');
      return { ok: true };
    }

    try {
      const res = await api.excluirEmpresa(id);
      if (!res.ok) return { ok: false, error: res.error };
      if (res.loggedOut) {
        clearSessionMeta();
        state.user = null;
        state.vagas = [];
        state.empresas = [];
        pushToast('Sua empresa foi excluída e a sessão foi encerrada.');
        renderScreen();
        return { ok: true };
      }
      if (res.empresas) state.empresas = res.empresas;
      pushToast('Empresa excluída com sucesso.');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: api.formatNetworkError(err) };
    }
  }

  async function handleLogout() {
    if (!state.demoMode) {
      try {
        await api.logoutEmpresa();
      } catch {
        // ignora erro de rede ao sair
      }
    }
    clearSessionMeta();
    state.demoMode = false;
    state.user = null;
    state.vagas = [];
    state.empresas = [];
    state.page = 'visualizar-vagas';
    pushToast('Você saiu da sua conta.');
    renderScreen();
  }

  function enterDemoMode() {
    const data = demo.load();
    state.demoMode = true;
    state.user = { ...data.user };
    state.vagas = [...data.vagas];
    state.empresas = [...data.empresas];
    state.empresasAvailable = true;
    state.empresasError = null;
    state.page = 'visualizar-vagas';
    pushToast('Modo Demonstração ativado com dados locais.');
    renderScreen();
  }

  /* =========================================================================
     Listeners de Eventos
     ========================================================================= */
  function bindEvents() {
    // Tabs de Login / Cadastro
    $('tab-login').addEventListener('click', () => switchAuthMode('login'));
    $('tab-register').addEventListener('click', () => switchAuthMode('register'));
    $('link-to-register').addEventListener('click', () => switchAuthMode('register'));
    $('link-to-login').addEventListener('click', () => switchAuthMode('login'));
    $('btn-enter-demo').addEventListener('click', enterDemoMode);

    // Mostrar / Ocultar senha
    document.querySelectorAll('[data-toggle-pwd]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = $(btn.getAttribute('data-toggle-pwd'));
        if (!target) return;
        target.type = target.type === 'password' ? 'text' : 'password';
      });
    });

    // Submit Login
    $('form-login').addEventListener('submit', async (e) => {
      e.preventDefault();
      showAuthMessage(null, '');
      const email = $('login-email').value.trim();
      const senha = $('login-senha').value;
      if (!email || !senha.trim()) {
        showAuthMessage('error', 'Preencha e-mail corporativo e senha.');
        return;
      }

      const btn = $('btn-login-submit');
      btn.disabled = true;
      btn.textContent = 'Entrando...';
      try {
        const res = await api.loginEmpresa(email, senha);
        if (!res.ok) {
          showAuthMessage('error', res.error || 'E-mail ou senha inválidos.');
          return;
        }
        state.backendError = null;
        state.demoMode = false;
        const razao = res.razaoSocial || 'Empresa';
        const prevMeta = readSessionMeta();
        const nextMeta = {
          email,
          cnpj: prevMeta.email === email ? prevMeta.cnpj : undefined,
          telefone: prevMeta.email === email ? prevMeta.telefone : undefined,
        };
        saveSessionMeta(nextMeta);
        state.vagas = res.vagas || [];
        state.user = { razao_social: razao, ...nextMeta };
        pushToast(`Bem-vindo, ${razao}!`);
        renderScreen();
        void refreshEmpresas();
      } catch (err) {
        const msg = api.formatNetworkError(err);
        state.backendError = msg;
        renderAuthAlerts();
        showAuthMessage('error', msg);
      } finally {
        btn.disabled = false;
        btn.textContent = 'Entrar no Sistema →';
      }
    });

    // Submit Cadastro
    $('form-register').addEventListener('submit', async (e) => {
      e.preventDefault();
      showAuthMessage(null, '');
      const payload = {
        razao_social: $('reg-razao').value.trim(),
        cnpj: $('reg-cnpj').value.trim(),
        email: $('reg-email').value.trim(),
        telefone: $('reg-telefone').value.trim(),
        senha: $('reg-senha').value,
      };

      if (!payload.razao_social || !payload.cnpj || !payload.email || !payload.senha.trim()) {
        showAuthMessage('error', 'Preencha todos os campos obrigatórios (Razão Social, CNPJ, E-mail e Senha).');
        return;
      }
      if (payload.senha.length < 6) {
        showAuthMessage('error', 'A senha deve ter ao menos 6 caracteres.');
        return;
      }

      const btn = $('btn-register-submit');
      btn.disabled = true;
      btn.textContent = 'Cadastrando...';
      try {
        const res = await api.cadastrarEmpresa(payload);
        if (!res.ok) {
          showAuthMessage('error', res.message || 'Não foi possível cadastrar a empresa.');
          return;
        }
        state.backendError = null;
        saveSessionMeta({
          email: payload.email,
          cnpj: payload.cnpj,
          telefone: payload.telefone,
        });
        pushToast(res.message);

        const autoLogin = await api.loginEmpresa(payload.email, payload.senha);
        if (autoLogin.ok) {
          state.demoMode = false;
          state.vagas = autoLogin.vagas || [];
          state.user = {
            razao_social: autoLogin.razaoSocial || payload.razao_social,
            email: payload.email,
            cnpj: payload.cnpj,
            telefone: payload.telefone,
          };
          renderScreen();
          void refreshEmpresas();
        } else {
          showAuthMessage('success', res.message);
        }
      } catch (err) {
        const msg = api.formatNetworkError(err);
        state.backendError = msg;
        renderAuthAlerts();
        showAuthMessage('error', msg);
      } finally {
        btn.disabled = false;
        btn.textContent = 'Cadastrar Empresa →';
      }
    });

    // Navegação delegada (qualquer botão com data-nav)
    document.addEventListener('click', (e) => {
      const navBtn = e.target.closest('[data-nav]');
      if (navBtn) {
        navigateTo(navBtn.getAttribute('data-nav'));
      }

      const closeModalBtn = e.target.closest('[data-close-modal]');
      if (closeModalBtn) {
        closeModal(closeModalBtn.getAttribute('data-close-modal'));
      }

      // Fechar dropdown ao clicar fora
      if (!e.target.closest('.avatar-menu')) {
        setAvatarDropdownOpen(false);
      }
    });

    // Fechar modal ao clicar no backdrop ou pressionar Esc
    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.classList.add('hidden');
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop').forEach((m) => m.classList.add('hidden'));
        setDrawerOpen(false);
        setAvatarDropdownOpen(false);
      }
    });

    // Dropdown & Mobile Drawer
    $('avatar-trigger').addEventListener('click', (e) => {
      e.stopPropagation();
      const isHidden = $('avatar-dropdown').classList.contains('hidden');
      setAvatarDropdownOpen(isHidden);
    });
    $('mobile-menu-btn').addEventListener('click', () => setDrawerOpen(true));
    $('mobile-drawer-close').addEventListener('click', () => setDrawerOpen(false));
    $('mobile-drawer-backdrop').addEventListener('click', () => setDrawerOpen(false));

    // Logout
    $('btn-logout-dropdown').addEventListener('click', () => void handleLogout());
    $('btn-logout-drawer').addEventListener('click', () => void handleLogout());
    $('btn-logout-settings').addEventListener('click', () => void handleLogout());

    // Filtros e Atualizar Vagas
    $('filter-busca').addEventListener('input', renderVagas);
    $('filter-modelo').addEventListener('change', renderVagas);
    $('filter-status').addEventListener('change', renderVagas);
    $('btn-refresh-vagas').addEventListener('click', () => void refreshVagas());

    // Ações nos cards de Vagas (Toggle, Editar, Excluir)
    $('vagas-list').addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.getAttribute('data-action');
      const id = Number(btn.getAttribute('data-id'));
      const vaga = state.vagas.find((v) => v.id === id);
      if (!vaga) return;

      if (action === 'toggle-vaga') {
        btn.disabled = true;
        const nextStatus = vaga.status === 'Aberta' ? 'Encerrada' : 'Aberta';
        const res = await handleSaveVaga({ ...vaga, status: nextStatus });
        btn.disabled = false;
        if (res.ok) renderVagas();
        else if (res.error) pushToast(res.error);
      } else if (action === 'edit-vaga') {
        $('modal-edit-vaga-title').textContent = `Editar Vaga #${vaga.id}`;
        $('edit-vaga-id').value = String(vaga.id);
        $('edit-vaga-titulo').value = vaga.titulo;
        $('edit-vaga-modelo').value = vaga.modelo;
        $('edit-vaga-status').value = vaga.status;
        $('edit-vaga-salario').value = vaga.salario !== null ? String(vaga.salario) : '';
        $('edit-vaga-descricao').value = vaga.descricao || '';
        openModal('modal-edit-vaga');
      } else if (action === 'delete-vaga') {
        state.deletingVagaId = vaga.id;
        $('delete-vaga-name').textContent = vaga.titulo;
        openModal('modal-delete-vaga');
      }
    });

    // Salvar Edição de Vaga
    $('form-edit-vaga').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = Number($('edit-vaga-id').value);
      const titulo = $('edit-vaga-titulo').value.trim();
      const salarioRaw = $('edit-vaga-salario').value.trim();
      const salario = salarioRaw !== '' ? Number.parseFloat(salarioRaw.replace(',', '.')) : null;

      if (!titulo) {
        pushToast('Informe o título da vaga.');
        return;
      }
      if (salario !== null && !Number.isFinite(salario)) {
        pushToast('Informe um valor numérico válido para o salário.');
        return;
      }

      const btn = $('btn-save-edit-vaga');
      btn.disabled = true;
      btn.textContent = 'Salvando...';
      const res = await handleSaveVaga({
        id,
        titulo,
        modelo: $('edit-vaga-modelo').value,
        status: $('edit-vaga-status').value,
        salario,
        descricao: $('edit-vaga-descricao').value.trim(),
      });
      btn.disabled = false;
      btn.textContent = 'Atualizar Vaga';

      if (res.ok) {
        closeModal('modal-edit-vaga');
        renderVagas();
      } else if (res.error) {
        pushToast(res.error);
      }
    });

    // Confirmar Exclusão de Vaga
    $('btn-confirm-delete-vaga').addEventListener('click', async () => {
      if (!state.deletingVagaId) return;
      const btn = $('btn-confirm-delete-vaga');
      btn.disabled = true;
      btn.textContent = 'Excluindo...';
      const res = await handleDeleteVaga(state.deletingVagaId);
      btn.disabled = false;
      btn.textContent = 'Confirmar Exclusão';
      if (res.ok) {
        state.deletingVagaId = null;
        closeModal('modal-delete-vaga');
        renderVagas();
      } else if (res.error) {
        pushToast(res.error);
      }
    });

    // Criar Nova Vaga — pills de modelo
    $('nova-modelo-group').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-modelo]');
      if (!btn) return;
      state.novaVagaModelo = btn.getAttribute('data-modelo');
      $('nova-modelo-group').querySelectorAll('.pill-option').forEach((el) => {
        el.classList.toggle('active', el === btn);
      });
    });

    // Submit Criar Nova Vaga
    $('form-criar-vaga').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = $('criar-vaga-error');
      errBox.classList.add('hidden');

      const titulo = $('nova-titulo').value.trim();
      const salarioRaw = $('nova-salario').value.trim();
      const salario = salarioRaw !== '' ? Number.parseFloat(salarioRaw.replace(',', '.')) : null;

      if (!titulo) {
        errBox.textContent = 'Preencha o título da vaga.';
        errBox.classList.remove('hidden');
        return;
      }
      if (salario !== null && !Number.isFinite(salario)) {
        errBox.textContent = 'Informe um salário válido ou deixe o campo em branco.';
        errBox.classList.remove('hidden');
        return;
      }

      const btn = $('btn-criar-vaga-submit');
      btn.disabled = true;
      btn.textContent = 'Publicando...';
      const res = await handleSaveVaga({
        titulo,
        modelo: state.novaVagaModelo,
        salario,
        status: $('nova-status').value,
        descricao: $('nova-descricao').value.trim(),
      });
      btn.disabled = false;
      btn.textContent = 'Publicar Vaga';

      if (!res.ok) {
        errBox.textContent = res.error || 'Erro ao publicar a vaga.';
        errBox.classList.remove('hidden');
        pushToast(errBox.textContent);
        return;
      }

      $('form-criar-vaga').reset();
      state.novaVagaModelo = 'Presencial';
      $('nova-modelo-group').querySelectorAll('.pill-option').forEach((el) => {
        el.classList.toggle('active', el.getAttribute('data-modelo') === 'Presencial');
      });
      navigateTo('visualizar-vagas');
    });

    // Empresas: Atualizar, Editar e Excluir
    $('btn-refresh-empresas').addEventListener('click', () => void refreshEmpresas());

    $('empresas-table-container').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.getAttribute('data-action');
      const id = Number(btn.getAttribute('data-id'));
      const emp = state.empresas.find((item) => item.id === id);
      if (!emp) return;

      if (action === 'edit-empresa') {
        $('modal-edit-empresa-title').textContent = `Editando Empresa #${emp.id}`;
        $('edit-emp-id').value = String(emp.id);
        $('edit-emp-razao').value = emp.razao_social;
        $('edit-emp-cnpj').value = emp.cnpj;
        $('edit-emp-email').value = emp.email;
        $('edit-emp-telefone').value = emp.telefone || '';
        openModal('modal-edit-empresa');
      } else if (action === 'delete-empresa') {
        state.deletingEmpresaId = emp.id;
        $('delete-empresa-name').textContent = emp.razao_social;
        openModal('modal-delete-empresa');
      }
    });

    $('form-edit-empresa').addEventListener('submit', async (e) => {
      e.preventDefault();
      const empresa = {
        id: Number($('edit-emp-id').value),
        razao_social: $('edit-emp-razao').value.trim(),
        cnpj: $('edit-emp-cnpj').value.trim(),
        email: $('edit-emp-email').value.trim(),
        telefone: $('edit-emp-telefone').value.trim(),
      };
      if (!empresa.razao_social || !empresa.cnpj || !empresa.email) {
        pushToast('Preencha Razão Social, CNPJ e E-mail.');
        return;
      }
      const btn = $('btn-save-edit-empresa');
      btn.disabled = true;
      btn.textContent = 'Salvando...';
      const res = await handleUpdateEmpresa(empresa);
      btn.disabled = false;
      btn.textContent = 'Salvar Alterações';
      if (res.ok) {
        closeModal('modal-edit-empresa');
        renderNavbar();
        renderEmpresas();
      } else if (res.error) {
        pushToast(res.error);
      }
    });

    $('btn-confirm-delete-empresa').addEventListener('click', async () => {
      if (!state.deletingEmpresaId) return;
      const btn = $('btn-confirm-delete-empresa');
      btn.disabled = true;
      btn.textContent = 'Excluindo...';
      const res = await handleDeleteEmpresa(state.deletingEmpresaId);
      btn.disabled = false;
      btn.textContent = 'Confirmar Exclusão';
      if (res.ok) {
        state.deletingEmpresaId = null;
        closeModal('modal-delete-empresa');
        if (state.user) renderEmpresas();
      } else if (res.error) {
        pushToast(res.error);
      }
    });

    // Quem Somos CTA -> abre o Assistente Virtual
    $('btn-fale-conosco').addEventListener('click', () => {
      if (chatbot) chatbot.open();
    });

    // Configurações Tabs e Conexão
    document.querySelectorAll('[data-settings-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchSettingsTab(btn.getAttribute('data-settings-tab')));
    });

    $('form-endpoints').addEventListener('submit', (e) => {
      e.preventDefault();
      cfg.save({
        apiBase: $('cfg-api-base').value,
        chatbotBase: $('cfg-chatbot-base').value,
      });
      pushToast('URLs salvas com sucesso.');
      renderConfiguracoes();
    });

    $('btn-reset-endpoints').addEventListener('click', () => {
      cfg.reset();
      pushToast('URLs restauradas para o padrão.');
      renderConfiguracoes();
    });

    const runConnectionCheck = async () => {
      await Promise.all([refreshVagas(), refreshEmpresas(), loadChatbotHealth()]);
      renderConfiguracoes();
      pushToast('Verificação de conexão concluída.');
    };

    $('btn-sync-session').addEventListener('click', () => void runConnectionCheck());
    $('btn-test-connection').addEventListener('click', () => void runConnectionCheck());
  }

  /* =========================================================================
     Inicialização
     ========================================================================= */
  async function bootstrap() {
    chatbot = global.Halfway.createChatbot({
      isDemoMode: () => state.demoMode,
      onFillForm: (dados) => {
        switchAuthMode('register');
        $('reg-razao').value = dados.razao_social || '';
        $('reg-cnpj').value = dados.cnpj || '';
        $('reg-email').value = dados.email || '';
        $('reg-telefone').value = dados.telefone || '';
        $('reg-senha').value = dados.senha || '';
        pushToast('Formulário preenchido automaticamente pelo Assistente Virtual.');
      },
      onRegistrationComplete: (email) => {
        switchAuthMode('login');
        if (email) $('login-email').value = email;
        showAuthMessage('success', 'Empresa cadastrada pelo Assistente Virtual! Faça login abaixo.');
        pushToast('Cadastro concluído! Você já pode fazer login.');
      },
      onVagasUpdated: async () => {
        await refreshVagas();
        pushToast('Lista de vagas sincronizada com o banco de dados.');
      },
    });

    bindEvents();

    try {
      const res = await api.fetchSessionAndVagas();
      if (res.error) {
        state.backendError = res.error;
      } else if (res.authenticated) {
        state.backendError = null;
        state.vagas = res.vagas;
        const meta = readSessionMeta();
        const razao = res.razaoSocial || 'Empresa';
        state.user = {
          razao_social: razao,
          email: meta.email || '',
          cnpj: meta.cnpj,
          telefone: meta.telefone,
        };
        const empRes = await api.fetchEmpresas().catch(() => null);
        if (empRes) {
          state.empresasAvailable = empRes.available;
          state.empresasError = empRes.error || null;
          if (empRes.available && empRes.authenticated) {
            state.empresas = empRes.empresas;
            syncUserWithEmpresas(razao, empRes.empresas, meta);
          }
        }
      }
    } catch (err) {
      state.backendError = api.formatNetworkError(err);
    }

    renderScreen();
  }

  document.addEventListener('DOMContentLoaded', () => {
    void bootstrap();
  });
})(window);
