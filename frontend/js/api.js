/**
 * Camada de comunicação com o Backend PHP (index.php, cadastro.php, vagas.php,
 * empresas.php, logout.php) e o Chatbot Python (POST /chat, GET /health).
 */
(function (global) {
  'use strict';

  function getBases() {
    return global.Halfway.config.load();
  }

  function endpoint(path) {
    const { apiBase } = getBases();
    return `${apiBase}/${path.replace(/^\/+/, '')}`;
  }

  function chatbotEndpoint(path) {
    const { chatbotBase } = getBases();
    return `${chatbotBase}/${path.replace(/^\/+/, '')}`;
  }

  /**
   * Corrige eventual dupla codificação UTF-8 vinda do PHP (ex.: "invÃ¡lidos").
   */
  function fixMojibake(text) {
    const cleaned = String(text || '').trim();
    if (!/[ÃÂ]/.test(cleaned)) return cleaned;
    try {
      const bytes = Uint8Array.from(cleaned, (ch) => ch.charCodeAt(0) & 0xff);
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      return cleaned;
    }
  }

  function parseHtml(html) {
    return new DOMParser().parseFromString(html, 'text/html');
  }

  function detectBackendFatalOrDbError(html) {
    if (html.includes('Erro na conexão com o banco de dados:')) {
      const doc = parseHtml(html);
      return (doc.body.textContent || html).trim();
    }
    if (/Fatal error:|Parse error:|Failed opening required/i.test(html)) {
      const doc = parseHtml(html);
      const raw = (doc.body.textContent || html).replace(/\s+/g, ' ').trim();
      return raw.slice(0, 260);
    }
    return null;
  }

  function parseSalario(raw) {
    const trimmed = String(raw || '').trim();
    if (!trimmed || /a combinar/i.test(trimmed)) return null;
    const normalized = trimmed.replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.');
    const parsed = Number.parseFloat(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }

  function parseModelo(raw) {
    const val = fixMojibake(raw);
    if (val === 'Presencial' || val === 'Híbrido' || val === 'Remoto') return val;
    const lower = val.toLowerCase();
    if (lower.includes('hibrid') || lower.includes('híbrid')) return 'Híbrido';
    if (lower.includes('remot')) return 'Remoto';
    return 'Presencial';
  }

  function parseVagaStatus(raw) {
    const val = fixMojibake(raw).toLowerCase();
    return val === 'encerrada' ? 'Encerrada' : 'Aberta';
  }

  function extractCompanyNameFromNavbar(doc) {
    const brandSpan = doc.querySelector('.navbar .brand span');
    if (brandSpan && (brandSpan.textContent || '').trim()) {
      return fixMojibake(brandSpan.textContent || '') || 'Empresa';
    }
    const navDiv = doc.querySelector('.navbar > div');
    if (!navDiv) return 'Empresa';
    const fullText = (navDiv.textContent || '').trim();
    const parts = fullText.split('|');
    const name = parts.length > 1 ? parts.slice(1).join('|').trim() : fullText;
    return fixMojibake(name) || 'Empresa';
  }

  function parseVagasPage(html) {
    const fatal = detectBackendFatalOrDbError(html);
    if (fatal) {
      return { authenticated: false, vagas: [], error: fatal };
    }

    const doc = parseHtml(html);
    const formVagas = doc.querySelector('#form-vaga, #form-vagas');
    if (!formVagas) {
      return { authenticated: false, vagas: [] };
    }

    const razaoSocial = extractCompanyNameFromNavbar(doc);
    const headerRow = doc.querySelector('table thead tr');
    const defaultDescricao = fixMojibake((headerRow && headerRow.getAttribute('data-descricao')) || '');

    const rows = Array.from(doc.querySelectorAll('table tbody tr'));
    const vagas = [];

    for (const row of rows) {
      const cells = Array.from(row.querySelectorAll('td'));
      if (cells.length < 6) continue;

      const actionsCell = cells[cells.length - 1];
      const editEl = actionsCell.querySelector('a[href*="editar="]');
      const deleteEl = actionsCell.querySelector('a[href*="excluir="]');
      const editLink = editEl ? editEl.getAttribute('href') || '' : '';
      const deleteLink = deleteEl ? deleteEl.getAttribute('href') || '' : '';
      const idMatch = editLink.match(/editar=(\d+)/) || deleteLink.match(/excluir=(\d+)/);

      let id = idMatch ? Number.parseInt(idMatch[1], 10) : NaN;
      if (!Number.isFinite(id)) {
        const idCellMatch = (cells[0].textContent || '').trim().match(/(\d+)/);
        id = idCellMatch ? Number.parseInt(idCellMatch[1], 10) : NaN;
      }
      if (!Number.isFinite(id)) continue;

      const hasQtdColumn = cells.length >= 7;
      const salarioCellText = hasQtdColumn ? cells[4].textContent || '' : cells[2].textContent || '';
      const statusCellText = hasQtdColumn ? cells[5].textContent || '' : cells[3].textContent || '';
      const descricaoCellText = hasQtdColumn
        ? defaultDescricao
        : fixMojibake(cells[4].textContent || '');

      vagas.push({
        id,
        titulo: fixMojibake(cells[1].textContent || ''),
        modelo: parseModelo(cells[2].textContent || ''),
        salario: parseSalario(salarioCellText),
        status: parseVagaStatus(statusCellText),
        descricao: descricaoCellText,
      });
    }

    return { authenticated: true, razaoSocial, vagas };
  }

  function parseEmpresasPage(html) {
    const fatal = detectBackendFatalOrDbError(html);
    if (fatal) {
      return { available: false, authenticated: true, empresas: [], error: fatal };
    }

    const doc = parseHtml(html);
    if (doc.querySelector('#form-login')) {
      return { available: true, authenticated: false, empresas: [] };
    }

    const table = doc.querySelector('table tbody');
    if (!table) {
      return {
        available: false,
        authenticated: true,
        empresas: [],
        error: 'Resposta inesperada de backend/empresas.php.',
      };
    }

    const rows = Array.from(table.querySelectorAll('tr'));
    const empresas = [];

    for (const row of rows) {
      const cells = Array.from(row.querySelectorAll('td'));
      if (cells.length < 5) continue;
      const id = Number.parseInt((cells[0].textContent || '').trim(), 10);
      if (!Number.isFinite(id)) continue;
      empresas.push({
        id,
        razao_social: fixMojibake(cells[1].textContent || ''),
        cnpj: (cells[2].textContent || '').trim(),
        email: (cells[3].textContent || '').trim(),
        telefone: (cells[4].textContent || '').trim(),
      });
    }

    return { available: true, authenticated: true, empresas };
  }

  async function fetchText(path, init) {
    const response = await fetch(endpoint(path), {
      credentials: 'include',
      ...(init || {}),
    });
    const text = await response.text();
    if (response.status >= 500 && !text.trim()) {
      throw new Error(`Erro interno (HTTP ${response.status}) no servidor PHP ao acessar ${path}.`);
    }
    return text;
  }

  async function fetchSessionAndVagas() {
    const html = await fetchText('vagas.php', { method: 'GET' });
    return parseVagasPage(html);
  }

  async function loginEmpresa(email, senha) {
    const body = new URLSearchParams({ email, senha });
    const html = await fetchText('index.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });

    const parsedVagas = parseVagasPage(html);
    if (parsedVagas.error) return { ok: false, error: parsedVagas.error };
    if (parsedVagas.authenticated) {
      return {
        ok: true,
        razaoSocial: parsedVagas.razaoSocial,
        vagas: parsedVagas.vagas,
      };
    }

    const doc = parseHtml(html);
    const errEl = doc.querySelector('#msg-erro');
    const errorMsg = errEl ? fixMojibake(errEl.textContent || '') : 'E-mail ou senha inválidos.';
    return { ok: false, error: errorMsg };
  }

  async function cadastrarEmpresa(payload) {
    const body = new URLSearchParams({
      razao_social: payload.razao_social,
      cnpj: payload.cnpj,
      email: payload.email,
      telefone: payload.telefone,
      senha: payload.senha,
    });

    const html = await fetchText('cadastro.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });

    const fatal = detectBackendFatalOrDbError(html);
    if (fatal) return { ok: false, message: fatal };

    const doc = parseHtml(html);
    const msgEl = doc.querySelector('#msg-retorno');
    if (!msgEl) {
      return { ok: false, message: 'Não foi possível confirmar o cadastro no servidor PHP.' };
    }

    const ok = msgEl.classList.contains('alert-success');
    const message = fixMojibake(msgEl.textContent || '');
    return {
      ok,
      message: message || (ok ? 'Empresa cadastrada com sucesso!' : 'Erro ao cadastrar empresa.'),
    };
  }

  async function logoutEmpresa() {
    await fetchText('logout.php', { method: 'GET' });
  }

  async function salvarVaga(payload) {
    const salarioStr =
      payload.salario !== null && Number.isFinite(payload.salario)
        ? payload.salario.toFixed(2)
        : '';

    const body = new URLSearchParams({
      id_vaga: payload.id ? String(payload.id) : '',
      titulo: payload.titulo,
      modelo: payload.modelo,
      salario: salarioStr,
      status: payload.status,
      descricao: payload.descricao,
    });

    const html = await fetchText('vagas.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });

    const parsed = parseVagasPage(html);
    if (parsed.error) return { ok: false, vagas: [], error: parsed.error };
    if (!parsed.authenticated) {
      return { ok: false, vagas: [], error: 'Sessão expirada. Faça login novamente.' };
    }
    return { ok: true, vagas: parsed.vagas, razaoSocial: parsed.razaoSocial };
  }

  async function excluirVaga(id) {
    const html = await fetchText(`vagas.php?excluir=${encodeURIComponent(String(id))}`, {
      method: 'GET',
    });

    const parsed = parseVagasPage(html);
    if (parsed.error) return { ok: false, vagas: [], error: parsed.error };
    if (!parsed.authenticated) {
      return { ok: false, vagas: [], error: 'Sessão expirada. Faça login novamente.' };
    }
    return { ok: true, vagas: parsed.vagas, razaoSocial: parsed.razaoSocial };
  }

  async function fetchEmpresas() {
    const html = await fetchText('empresas.php', { method: 'GET' });
    return parseEmpresasPage(html);
  }

  async function atualizarEmpresa(empresa) {
    const body = new URLSearchParams({
      id_editar: String(empresa.id),
      razao_social: empresa.razao_social,
      cnpj: empresa.cnpj,
      email: empresa.email,
      telefone: empresa.telefone,
    });

    const html = await fetchText('empresas.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });

    const parsed = parseEmpresasPage(html);
    if (!parsed.available) return { ok: false, error: parsed.error };
    if (!parsed.authenticated) {
      return { ok: false, error: 'Sessão expirada. Faça login novamente.' };
    }
    return { ok: true, empresas: parsed.empresas };
  }

  async function excluirEmpresa(id) {
    const html = await fetchText(`empresas.php?excluir=${encodeURIComponent(String(id))}`, {
      method: 'GET',
    });

    const parsed = parseEmpresasPage(html);
    if (!parsed.available) return { ok: false, error: parsed.error };
    if (!parsed.authenticated) {
      return { ok: true, loggedOut: true, empresas: [] };
    }
    return { ok: true, loggedOut: false, empresas: parsed.empresas };
  }

  async function enviarMensagemChatbot(mensagem, contexto) {
    const response = await fetch(chatbotEndpoint('chat'), {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mensagem, contexto: contexto || { autenticado: false } }),
    });

    if (!response.ok) {
      throw new Error(`Servidor do chatbot Python indisponível (HTTP ${response.status}).`);
    }

    const data = await response.json();
    return {
      resposta: data.resposta || '',
      intencao: data.intencao,
      etapa: data.etapa ?? null,
      preencherFormulario: data.preencherFormulario ?? null,
      cadastroConcluido: Boolean(data.cadastroConcluido),
      vagasAtualizadas: Boolean(data.vagasAtualizadas),
      sugestoes: Array.isArray(data.sugestoes) ? data.sugestoes : undefined,
    };
  }

  async function verificarSaudeChatbot() {
    try {
      const response = await fetch(chatbotEndpoint('health'), {
        method: 'GET',
        credentials: 'include',
      });
      if (!response.ok) return { ok: false, error: `HTTP ${response.status}` };
      return await response.json();
    } catch {
      const { chatbotBase } = getBases();
      return {
        ok: false,
        error: `Servidor Python não está rodando em ${chatbotBase}.`,
      };
    }
  }

  function formatNetworkError(err) {
    if (err instanceof Error && err.message) {
      if (/Failed to fetch|NetworkError|ECONNREFUSED|Load failed/i.test(err.message)) {
        return 'Não foi possível conectar ao servidor PHP do backend. Verifique se o PHP e o MySQL estão em execução.';
      }
      return err.message;
    }
    return 'Erro de comunicação com o servidor PHP.';
  }

  global.Halfway = global.Halfway || {};
  global.Halfway.api = {
    fetchSessionAndVagas,
    loginEmpresa,
    cadastrarEmpresa,
    logoutEmpresa,
    salvarVaga,
    excluirVaga,
    fetchEmpresas,
    atualizarEmpresa,
    excluirEmpresa,
    enviarMensagemChatbot,
    verificarSaudeChatbot,
    formatNetworkError,
  };
})(window);
