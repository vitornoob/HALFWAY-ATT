/**
 * Configuração das URLs do Backend PHP e do Chatbot Python.
 * Você pode ajustar os valores padrão abaixo ou alterá-los diretamente
 * na aba "Configurações -> Conexão Backend" dentro do aplicativo.
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'halfway_endpoints_config';

  function detectDefaultApiBase() {
    // Se estiver rodando no Apache/XAMPP em .../HalfWay/frontend/, aponta para ../backend
    if (global.location && global.location.protocol.startsWith('http')) {
      const path = global.location.pathname || '';
      if (path.includes('/frontend')) {
        return '../backend';
      }
    }
    // Padrão para php -S localhost:8000 -t backend
    return 'http://localhost:8000';
  }

  const DEFAULTS = {
    apiBase: detectDefaultApiBase(),
    chatbotBase: 'http://localhost:5000',
  };

  function loadConfig() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULTS };
      const parsed = JSON.parse(raw);
      return {
        apiBase: (parsed.apiBase || DEFAULTS.apiBase).replace(/\/+$/, ''),
        chatbotBase: (parsed.chatbotBase || DEFAULTS.chatbotBase).replace(/\/+$/, ''),
      };
    } catch {
      return { ...DEFAULTS };
    }
  }

  function saveConfig(next) {
    const clean = {
      apiBase: (next.apiBase || DEFAULTS.apiBase).trim().replace(/\/+$/, ''),
      chatbotBase: (next.chatbotBase || DEFAULTS.chatbotBase).trim().replace(/\/+$/, ''),
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // ignora erro de armazenamento
    }
    return clean;
  }

  function resetConfig() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignora
    }
    return { ...DEFAULTS };
  }

  global.Halfway = global.Halfway || {};
  global.Halfway.config = {
    DEFAULTS,
    load: loadConfig,
    save: saveConfig,
    reset: resetConfig,
  };
})(window);
