/**
 * Modo Demonstração opcional (armazenado no localStorage).
 * Permite testar todas as telas, CRUD de vagas, empresas e chatbot
 * mesmo quando o servidor PHP/MySQL local não está rodando.
 */
(function (global) {
  'use strict';

  const DEMO_KEY = 'halfway_demo_data_v1';

  function initialData() {
    return {
      user: {
        id: 1,
        razao_social: 'Tech Solutions Ltda',
        cnpj: '12.345.678/0001-90',
        email: 'contato@techsolutions.com.br',
        telefone: '(81) 99999-9999',
      },
      vagas: [
        {
          id: 101,
          titulo: 'Desenvolvedor Front-end Júnior',
          modelo: 'Híbrido',
          salario: 3800,
          status: 'Aberta',
          descricao: 'HTML5, CSS3, JavaScript puro e consumo de APIs REST. Ambiente colaborativo com mentoria semanal.',
        },
        {
          id: 102,
          titulo: 'Analista de Suporte e Banco de Dados',
          modelo: 'Presencial',
          salario: 3200,
          status: 'Aberta',
          descricao: 'Experiência com MySQL, consultas SQL, atendimento a clientes e manutenção de rotinas PHP.',
        },
        {
          id: 103,
          titulo: 'Estágio em Desenvolvimento Web',
          modelo: 'Remoto',
          salario: null,
          status: 'Encerrada',
          descricao: 'Estudantes de Análise e Desenvolvimento de Sistemas ou Ciência da Computação. Bolsa a combinar.',
        },
      ],
      empresas: [
        {
          id: 1,
          razao_social: 'Tech Solutions Ltda',
          cnpj: '12.345.678/0001-90',
          email: 'contato@techsolutions.com.br',
          telefone: '(81) 99999-9999',
        },
        {
          id: 2,
          razao_social: 'Recife Digital Studio',
          cnpj: '98.765.432/0001-10',
          email: 'rh@recifedigital.com.br',
          telefone: '(81) 98888-1234',
        },
      ],
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(DEMO_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignora
    }
    const seed = initialData();
    save(seed);
    return seed;
  }

  function save(data) {
    try {
      localStorage.setItem(DEMO_KEY, JSON.stringify(data));
    } catch {
      // ignora
    }
  }

  function replyChatbot(mensagem, autenticado) {
    const lower = mensagem.toLowerCase();
    const data = load();

    if (!autenticado) {
      if (lower.includes('vaga')) {
        const abertas = data.vagas.filter((v) => v.status === 'Aberta');
        const lista = abertas.map((v) => `• **${v.titulo}** (${v.modelo})`).join('\n');
        return {
          resposta: `Encontrei **${abertas.length} vaga(s) aberta(s)** no modo demonstração:\n${lista}`,
          sugestoes: ['Cadastrar empresa', 'Quais dados?', 'É gratuito?'],
        };
      }
      if (lower.includes('dado')) {
        return {
          resposta: 'Para cadastrar sua empresa precisamos de: **Razão Social**, **CNPJ**, **E-mail Corporativo**, **Telefone** (opcional) e **Senha** (mínimo 6 caracteres).',
          sugestoes: ['Cadastrar empresa', 'Vagas abertas'],
        };
      }
      if (lower.includes('gratuito')) {
        return {
          resposta: 'Sim! O portal **HalfWay** é totalmente gratuito para publicação e gestão de vagas empresariais.',
          sugestoes: ['Cadastrar empresa', 'Vagas abertas'],
        };
      }
      return {
        resposta: 'No **Modo Demonstração**, você pode clicar em **"Entrar no Modo Demonstração"** abaixo do formulário ou preencher o cadastro manualmente. Quando o servidor Python (`chatbot/app.py`) estiver ativo, o fluxo guiado completo funciona conectado ao MySQL!',
        sugestoes: ['Vagas abertas', 'Quais dados?', 'É gratuito?'],
      };
    }

    if (lower.includes('resumo')) {
      const abertas = data.vagas.filter((v) => v.status === 'Aberta').length;
      const encerradas = data.vagas.filter((v) => v.status === 'Encerrada').length;
      return {
        resposta: `**Resumo (Modo Demonstração)**\n• Total de vagas: **${data.vagas.length}**\n• Abertas: **${abertas}**\n• Encerradas: **${encerradas}**\n• Empresas cadastradas: **${data.empresas.length}**`,
        sugestoes: ['Minhas vagas', 'Criar vaga', 'Ajuda'],
      };
    }

    if (lower.includes('minhas vagas') || lower.includes('vagas')) {
      if (!data.vagas.length) {
        return { resposta: 'Você ainda não possui vagas cadastradas.', sugestoes: ['Criar vaga', 'Resumo'] };
      }
      const lista = data.vagas
        .map((v) => `• **#${v.id} ${v.titulo}** — ${v.modelo} (${v.status})`)
        .join('\n');
      return {
        resposta: `Suas vagas atuais:\n${lista}`,
        sugestoes: ['Resumo', 'Ajuda'],
      };
    }

    return {
      resposta: 'Estou respondendo em **Modo Demonstração** (servidor Python offline). Você pode pedir **"Minhas vagas"** ou **"Resumo"**, ou usar os botões da interface para criar, editar e excluir vagas.',
      sugestoes: ['Minhas vagas', 'Resumo', 'Ajuda'],
    };
  }

  global.Halfway = global.Halfway || {};
  global.Halfway.demo = {
    load,
    save,
    replyChatbot,
  };
})(window);
