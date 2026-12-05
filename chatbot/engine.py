from __future__ import annotations

import re
import unicodedata
from typing import Any

from db import DatabaseError, DuplicateEmpresaError, MySQLRepository

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
MODELO_MAP = {
    "presencial": "Presencial",
    "hibrido": "Híbrido",
    "remoto": "Remoto",
}


def normalizar(texto: str) -> str:
    nfkd = unicodedata.normalize("NFKD", texto.lower().strip())
    return "".join(ch for ch in nfkd if not unicodedata.combining(ch))


def formatar_cnpj(digitos: str) -> str:
    return f"{digitos[:2]}.{digitos[2:5]}.{digitos[5:8]}/{digitos[8:12]}-{digitos[12:14]}"


def formatar_salario(valor: float | None) -> str:
    if valor is None:
        return "A combinar"
    formatado = f"{valor:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    return f"R$ {formatado}"


def extrair_salario(texto: str) -> tuple[bool, float | None]:
    norm = normalizar(texto)
    if norm in {"pular", "a combinar", "combinar", "sem salario", "nao informar", "opcional"}:
        return True, None
    limpo = re.sub(r"[^\d,\.]", "", texto)
    if not limpo:
        return False, None
    if "," in limpo and "." in limpo:
        limpo = limpo.replace(".", "").replace(",", ".")
    elif "," in limpo:
        limpo = limpo.replace(",", ".")
    try:
        valor = float(limpo)
        if valor < 0:
            return False, None
        return True, round(valor, 2)
    except ValueError:
        return False, None


def detectar_intencao(texto: str, em_fluxo: bool = False) -> str:
    t = normalizar(texto)

    if re.search(r"\b(reiniciar|recomecar|cancelar|limpar|reset|sair)\b", t):
        return "REINICIAR"
    if re.search(r"\b(sim|confirmar|confirmo|pode cadastrar|pode publicar|ok|beleza)\b", t):
        return "CONFIRMAR"
    if re.search(r"\b(encerrar|fechar)\s+vaga\b", t):
        return "ENCERRAR_VAGA"
    if re.search(r"\b(reabrir|abrir|ativar)\s+vaga\b", t):
        return "REABRIR_VAGA"
    if re.search(r"\b(criar|nova|publicar|cadastrar)\s+(uma\s+)?vaga\b", t):
        return "CRIAR_VAGA"
    if re.search(r"\b(cadastrar|registrar|criar)\s+(uma\s+)?empresa\b", t):
        return "INICIAR_CADASTRO"
    if re.search(r"\b(listar|minhas|ver|mostrar|quais|buscar|procurar)\s+(as\s+)?vagas?\b", t) or re.search(
        r"\bvagas?\s+(abertas?|encerradas?|remotas?|hibridas?|presenciais?)\b", t
    ):
        return "LISTAR_VAGAS"
    if re.search(r"\b(resumo|estatisticas?|dashboard|quantas\s+vagas|relatorio)\b", t):
        return "RESUMO"
    if re.search(r"\b(gratis|gratuito|custo|valor|pagar)\b", t):
        return "DUVIDA_CUSTO"
    if re.search(r"\b(dados|obrigatorio|obrigatorios|precisa|quais\s+dados)\b", t):
        return "DUVIDA_DADOS"
    if not em_fluxo and re.search(r"\b(oi|ola|bom dia|boa tarde|boa noite|hey|hello)\b", t):
        return "SAUDACAO"
    if re.search(r"\b(ajuda|menu|comandos|o que voce faz|duvida)\b", t):
        return "AJUDA"
    if not em_fluxo and re.search(r"\b(vaga|vagas|emprego|publicar)\b", t):
        return "DUVIDA_VAGAS"
    return "DADO_FLUXO"


class ChatbotEngine:
    """Motor conversacional em Python baseado no schema e funcionalidades do HalfWay / PI Vagas."""

    def __init__(self, repo: MySQLRepository) -> None:
        self.repo = repo

    def _sugestoes(self, autenticado: bool, fluxo: str | None) -> list[str]:
        if fluxo:
            return ["Quais dados?", "Reiniciar"]
        if autenticado:
            return ["Minhas vagas", "Criar vaga", "Resumo", "Ajuda"]
        return ["Cadastrar empresa", "Vagas abertas", "Quais dados?", "É gratuito?"]

    def _resolver_empresa_logada(self, contexto: dict[str, Any]) -> dict[str, Any] | None:
        if not contexto.get("autenticado"):
            return None
        email = (contexto.get("empresa_email") or "").strip() or None
        razao = (contexto.get("empresa_razao_social") or "").strip() or None
        if not email and not razao:
            return None
        return self.repo.buscar_empresa(email=email, razao_social=razao)

    def _formatar_lista_vagas(self, vagas: list[dict[str, Any]], titulo_lista: str) -> str:
        if not vagas:
            return f"{titulo_lista}\n\nNenhuma vaga encontrada no banco de dados."
        linhas = [titulo_lista, ""]
        for v in vagas:
            salario = formatar_salario(v.get("salario"))
            linhas.append(
                f"• **#{v['id']} {v['titulo']}** — {v['modelo']} | {salario} | **{v['status']}**"
            )
        return "\n".join(linhas)

    def processar(
        self,
        sessao_id: str,
        mensagem: str,
        estado: dict[str, Any],
        contexto: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        texto = mensagem.strip()
        ctx = contexto or {}
        autenticado = bool(ctx.get("autenticado"))

        if not texto:
            return {
                "resposta": "Por favor, digite uma mensagem para continuarmos.",
                "intencao": "VAZIO",
                "etapa": estado.get("etapa"),
                "preencherFormulario": None,
                "cadastroConcluido": False,
                "vagasAtualizadas": False,
                "sugestoes": self._sugestoes(autenticado, estado.get("fluxo")),
            }

        fluxo_atual = estado.get("fluxo")
        etapa_atual = estado.get("etapa")

        # Compatibilidade com o fluxo original de cadastro quando na tela de login/cadastro
        em_fluxo = bool(fluxo_atual and etapa_atual)
        intencao = detectar_intencao(texto, em_fluxo=em_fluxo)
        self.repo.registrar_mensagem(sessao_id, "usuario", texto, intencao)

        resposta = ""
        preencher_formulario: dict[str, Any] | None = None
        cadastro_concluido = False
        vagas_atualizadas = False

        # 1. Comandos globais / dúvidas fora do fluxo linear
        if intencao == "REINICIAR":
            estado.clear()
            if autenticado:
                resposta = (
                    "Conversa reiniciada! Como posso ajudar sua empresa agora?\n"
                    "Você pode pedir **Minhas vagas**, **Criar vaga**, **Resumo** ou **Encerrar vaga #ID**."
                )
            else:
                estado["fluxo"] = "cadastro_empresa"
                estado["etapa"] = "razao_social"
                estado["dados"] = {}
                resposta = "Fluxo reiniciado! Vamos começar novamente. Qual é a **Razão Social** da sua empresa?"

        elif intencao == "DUVIDA_DADOS":
            if fluxo_atual == "criar_vaga":
                resposta = (
                    "Para publicar uma vaga precisamos de: **Título**, **Modelo** "
                    "(Presencial, Híbrido ou Remoto), **Salário** (opcional) e **Descrição**. "
                    "Vamos continuar de onde paramos!"
                )
            else:
                resposta = (
                    "Para cadastrar sua empresa precisamos de: **Razão Social**, **CNPJ**, "
                    "**E-mail Corporativo**, **Telefone** (opcional) e **Senha** (mínimo 6 caracteres). "
                    "Vamos continuar de onde paramos!"
                )

        elif intencao == "DUVIDA_CUSTO":
            resposta = (
                "O cadastro de empresas e a publicação de vagas no **HalfWay / PI Vagas** "
                "são 100% gratuitos! Podemos continuar?"
            )

        elif intencao == "DUVIDA_VAGAS":
            resposta = (
                "Assim que sua empresa estiver cadastrada e logada, você pode publicar, editar, "
                "encerrar e consultar vagas tanto pelo painel quanto diretamente por este chat!"
            )

        elif intencao == "SAUDACAO":
            if autenticado:
                nome = ctx.get("empresa_razao_social") or "empresa"
                resposta = (
                    f"Olá, **{nome}**! Sou o assistente Python do HalfWay.\n"
                    "Posso listar suas vagas, publicar uma nova vaga, encerrar/reabrir vagas ou gerar um resumo."
                )
            else:
                resposta = (
                    "Olá! Sou o assistente virtual em Python do **HalfWay**.\n"
                    "Posso guiar o **cadastro da sua empresa**, preencher o formulário automaticamente "
                    "ou consultar **vagas abertas**."
                )

        elif intencao == "AJUDA":
            if autenticado:
                resposta = (
                    "Comandos disponíveis no painel:\n"
                    "• **Minhas vagas** (ou **Vagas remotas / abertas / encerradas**)\n"
                    "• **Criar vaga** — passo a passo para publicar no banco\n"
                    "• **Encerrar vaga #ID** ou **Reabrir vaga #ID**\n"
                    "• **Resumo** — estatísticas da sua empresa\n"
                    "• **Reiniciar** — cancela o fluxo atual"
                )
            else:
                resposta = (
                    "Comandos disponíveis:\n"
                    "• **Cadastrar empresa** — cadastro guiado + preenchimento automático\n"
                    "• **Vagas abertas** — consulta oportunidades abertas no banco\n"
                    "• **Quais dados?** / **É gratuito?** — dúvidas frequentes\n"
                    "• **Reiniciar** — recomeça o cadastro do zero"
                )

        elif intencao == "INICIAR_CADASTRO":
            estado["fluxo"] = "cadastro_empresa"
            estado["etapa"] = "razao_social"
            estado["dados"] = {}
            resposta = "Perfeito! Vamos cadastrar sua empresa.\n\n1️⃣ Qual é a **Razão Social** da sua empresa?"

        elif intencao == "CRIAR_VAGA":
            if not autenticado:
                resposta = (
                    "Para publicar uma vaga pelo chat, primeiro faça login com sua empresa. "
                    "Se ainda não tem conta, digite **Cadastrar empresa**!"
                )
            else:
                estado["fluxo"] = "criar_vaga"
                estado["etapa"] = "titulo"
                estado["dados"] = {}
                resposta = (
                    "Ótimo! Vamos publicar uma nova vaga no banco de dados.\n\n"
                    "1️⃣ Qual será o **título da vaga**? (ex: Desenvolvedor Web Júnior)"
                )

        elif intencao == "LISTAR_VAGAS":
            resposta = self._handle_listar_vagas(texto, ctx, autenticado)

        elif intencao == "RESUMO":
            resposta = self._handle_resumo(ctx, autenticado)

        elif intencao in {"ENCERRAR_VAGA", "REABRIR_VAGA"}:
            novo_status = "Encerrada" if intencao == "ENCERRAR_VAGA" else "Aberta"
            resposta, vagas_atualizadas = self._handle_alterar_status_vaga(texto, ctx, autenticado, novo_status)

        else:
            # 2. Continua o fluxo ativo ou inicia cadastro na tela não autenticada
            if not fluxo_atual and not autenticado:
                estado["fluxo"] = "cadastro_empresa"
                estado["etapa"] = "razao_social"
                estado["dados"] = {}
                fluxo_atual = "cadastro_empresa"
                etapa_atual = "razao_social"

            if fluxo_atual == "cadastro_empresa":
                resposta, preencher_formulario, cadastro_concluido = self._step_cadastro_empresa(
                    texto, intencao, estado
                )
            elif fluxo_atual == "criar_vaga":
                resposta, vagas_atualizadas = self._step_criar_vaga(texto, intencao, estado, ctx)
            else:
                resposta = (
                    "Não entendi o comando. Experimente digitar **Minhas vagas**, **Criar vaga**, "
                    "**Resumo** ou **Ajuda**."
                )

        self.repo.registrar_mensagem(sessao_id, "bot", resposta, estado.get("etapa") or intencao)

        return {
            "resposta": resposta,
            "intencao": intencao,
            "etapa": estado.get("etapa"),
            "preencherFormulario": preencher_formulario,
            "cadastroConcluido": cadastro_concluido,
            "vagasAtualizadas": vagas_atualizadas,
            "sugestoes": self._sugestoes(autenticado, estado.get("fluxo")),
        }

    def _handle_listar_vagas(self, texto: str, ctx: dict[str, Any], autenticado: bool) -> str:
        t = normalizar(texto)
        modelo = None
        if "remot" in t:
            modelo = "Remoto"
        elif "hibrid" in t:
            modelo = "Híbrido"
        elif "presencial" in t:
            modelo = "Presencial"

        status = None
        if "abert" in t:
            status = "Aberta"
        elif "encerrad" in t or "fechad" in t:
            status = "Encerrada"
        elif not autenticado:
            status = "Aberta"

        busca = None
        m = re.search(r"(?:buscar|procurar)\s+vagas?\s+(.+)", t)
        if m:
            busca = m.group(1).strip()

        try:
            empresa = self._resolver_empresa_logada(ctx) if autenticado else None
            empresa_id = int(empresa["id"]) if empresa else None
            vagas = self.repo.listar_vagas(
                empresa_id=empresa_id,
                modelo=modelo,
                status=status,
                busca=busca,
                limite=8,
            )
            cabecalho = (
                f"📋 **Vagas de {empresa['razao_social']}**"
                if empresa
                else "📋 **Vagas abertas no portal**"
            )
            return self._formatar_lista_vagas(vagas, cabecalho)
        except DatabaseError as exc:
            return f"Não consegui consultar as vagas no MySQL agora. Verifique se o banco `pi_vagas` está rodando.\n({exc})"

    def _handle_resumo(self, ctx: dict[str, Any], autenticado: bool) -> str:
        try:
            empresa = self._resolver_empresa_logada(ctx) if autenticado else None
            empresa_id = int(empresa["id"]) if empresa else None
            dados = self.repo.obter_resumo(empresa_id=empresa_id)
            escopo = f"da empresa **{empresa['razao_social']}**" if empresa else "do portal **HalfWay**"
            return (
                f"📊 **Resumo {escopo}:**\n"
                f"• Vagas abertas: **{dados['abertas']}**\n"
                f"• Vagas encerradas: **{dados['encerradas']}**\n"
                f"• Total de vagas: **{dados['total_vagas']}**\n"
                f"• Empresas cadastradas no sistema: **{dados['total_empresas']}**"
            )
        except DatabaseError as exc:
            return f"Não consegui gerar o resumo no MySQL agora.\n({exc})"

    def _handle_alterar_status_vaga(
        self,
        texto: str,
        ctx: dict[str, Any],
        autenticado: bool,
        novo_status: str,
    ) -> tuple[str, bool]:
        if not autenticado:
            return "Faça login com sua empresa para encerrar ou reabrir vagas.", False

        match = re.search(r"#?(\d+)", texto)
        if not match:
            acao = "encerrar" if novo_status == "Encerrada" else "reabrir"
            return f"Informe o número da vaga. Exemplo: **{acao} vaga #1**.", False

        vaga_id = int(match.group(1))
        try:
            empresa = self._resolver_empresa_logada(ctx)
            if not empresa:
                return "Não consegui identificar sua empresa no banco de dados.", False
            atualizou = self.repo.atualizar_status_vaga(vaga_id, int(empresa["id"]), novo_status)
            if not atualizou:
                return f"Não encontrei a vaga **#{vaga_id}** vinculada à sua empresa.", False
            return f"Vaga **#{vaga_id}** atualizada para **{novo_status}** com sucesso!", True
        except DatabaseError as exc:
            return f"Erro ao atualizar a vaga no MySQL.\n({exc})", False

    def _step_cadastro_empresa(
        self,
        texto: str,
        intencao: str,
        estado: dict[str, Any],
    ) -> tuple[str, dict[str, Any] | None, bool]:
        etapa = estado.get("etapa", "razao_social")
        dados: dict[str, Any] = estado.setdefault("dados", {})

        if etapa == "razao_social":
            if len(texto) < 3:
                return "Por favor, informe uma **Razão Social** válida (mínimo 3 caracteres).", None, False
            dados["razao_social"] = texto
            estado["etapa"] = "cnpj"
            return (
                f"Ótimo, **{texto}**! Agora digite o **CNPJ** da empresa (ex: 00.000.000/0001-00).",
                None,
                False,
            )

        if etapa == "cnpj":
            digitos = re.sub(r"\D", "", texto)
            if len(digitos) != 14:
                return (
                    "O CNPJ precisa ter **14 dígitos**. Por favor, digite o CNPJ novamente (ex: 12.345.678/0001-90).",
                    None,
                    False,
                )
            dados["cnpj"] = formatar_cnpj(digitos)
            estado["etapa"] = "email"
            return f"CNPJ **{dados['cnpj']}** registrado! Qual será o **e-mail corporativo** para login?", None, False

        if etapa == "email":
            if not EMAIL_RE.match(texto):
                return (
                    "Esse e-mail não parece válido. Digite um **e-mail corporativo** válido (ex: contato@empresa.com.br).",
                    None,
                    False,
                )
            dados["email"] = texto
            estado["etapa"] = "telefone"
            return "Perfeito! Agora informe um **telefone/WhatsApp** comercial (ou digite **pular**).", None, False

        if etapa == "telefone":
            dados["telefone"] = "" if normalizar(texto) == "pular" else texto[:20]
            estado["etapa"] = "senha"
            return "Quase lá! Crie uma **senha de acesso** com pelo menos 6 caracteres.", None, False

        if etapa == "senha":
            if len(texto) < 6:
                return "Por segurança, a senha deve ter no mínimo **6 caracteres**. Digite uma nova senha:", None, False
            dados["senha"] = texto
            estado["etapa"] = "confirmacao"
            tel_texto = dados["telefone"] or "Não informado"
            resumo = (
                "Confira os dados coletados:\n"
                f"• **Razão Social:** {dados['razao_social']}\n"
                f"• **CNPJ:** {dados['cnpj']}\n"
                f"• **E-mail:** {dados['email']}\n"
                f"• **Telefone:** {tel_texto}\n\n"
                "Digite **Confirmar** para salvar o cadastro no banco de dados ou **Reiniciar** para corrigir."
            )
            return resumo, dict(dados), False

        if etapa == "confirmacao":
            if intencao == "CONFIRMAR":
                try:
                    self.repo.criar_empresa(
                        razao_social=dados["razao_social"],
                        cnpj=dados["cnpj"],
                        email=dados["email"],
                        telefone=dados["telefone"],
                        senha=dados["senha"],
                    )
                    estado.clear()
                    return (
                        "Cadastro concluído com sucesso! Sua empresa já está registrada no MySQL (`pi_vagas`). "
                        "Você já pode fazer login com seu e-mail e senha.",
                        None,
                        True,
                    )
                except DuplicateEmpresaError:
                    return (
                        "Não foi possível concluir: este **CNPJ ou E-mail** já está cadastrado no sistema. "
                        "Digite **Reiniciar** para tentar com outros dados.",
                        None,
                        False,
                    )
                except DatabaseError as exc:
                    return (
                        f"Não foi possível salvar no banco de dados MySQL agora. "
                        f"Verifique se o MySQL/phpMyAdmin está ligado e tente **Confirmar** novamente.\n({exc})",
                        None,
                        False,
                    )
            return "Digite **Confirmar** para finalizar o cadastro ou **Reiniciar** para começar de novo.", None, False

        estado.clear()
        return "Fluxo reiniciado. Digite **Cadastrar empresa** para começar.", None, False

    def _step_criar_vaga(
        self,
        texto: str,
        intencao: str,
        estado: dict[str, Any],
        ctx: dict[str, Any],
    ) -> tuple[str, bool]:
        etapa = estado.get("etapa", "titulo")
        dados: dict[str, Any] = estado.setdefault("dados", {})

        if etapa == "titulo":
            if len(texto) < 3:
                return "Informe um **título** válido para a vaga (mínimo 3 caracteres).", False
            dados["titulo"] = texto[:120]
            estado["etapa"] = "modelo"
            return (
                f"Título **{dados['titulo']}** anotado!\n"
                "2️⃣ Qual é o **modelo de trabalho**? Digite **Presencial**, **Híbrido** ou **Remoto**.",
                False,
            )

        if etapa == "modelo":
            modelo = MODELO_MAP.get(normalizar(texto))
            if not modelo:
                return "Escolha um modelo válido: **Presencial**, **Híbrido** ou **Remoto**.", False
            dados["modelo"] = modelo
            estado["etapa"] = "salario"
            return (
                f"Modelo **{modelo}** selecionado!\n"
                "3️⃣ Qual é o **salário (R$)**? (ex: 3500.00 ou digite **a combinar**)",
                False,
            )

        if etapa == "salario":
            ok, valor = extrair_salario(texto)
            if not ok:
                return "Não consegui entender o valor. Digite um número (ex: **3500**) ou **a combinar**.", False
            dados["salario"] = valor
            estado["etapa"] = "descricao"
            return (
                "4️⃣ Agora informe os **requisitos / descrição** da vaga (ou digite **pular**).",
                False,
            )

        if etapa == "descricao":
            dados["descricao"] = "" if normalizar(texto) == "pular" else texto
            estado["etapa"] = "confirmacao_vaga"
            resumo = (
                "Confira os dados da nova vaga:\n"
                f"• **Título:** {dados['titulo']}\n"
                f"• **Modelo:** {dados['modelo']}\n"
                f"• **Salário:** {formatar_salario(dados['salario'])}\n"
                f"• **Descrição:** {dados['descricao'] or 'Não informada'}\n\n"
                "Digite **Confirmar** para publicar no banco de dados ou **Reiniciar** para cancelar."
            )
            return resumo, False

        if etapa == "confirmacao_vaga":
            if intencao == "CONFIRMAR":
                try:
                    empresa = self._resolver_empresa_logada(ctx)
                    if not empresa:
                        return "Não consegui localizar sua empresa no banco de dados. Faça login novamente.", False
                    vaga_id = self.repo.criar_vaga(
                        empresa_id=int(empresa["id"]),
                        titulo=dados["titulo"],
                        modelo=dados["modelo"],
                        salario=dados["salario"],
                        descricao=dados["descricao"],
                        status="Aberta",
                    )
                    estado.clear()
                    return f"Vaga **#{vaga_id} ({dados['titulo']})** publicada com sucesso!", True
                except DatabaseError as exc:
                    return f"Erro ao gravar a vaga no MySQL.\n({exc})", False
            return "Digite **Confirmar** para publicar a vaga ou **Reiniciar** para cancelar.", False

        estado.clear()
        return "Fluxo cancelado. Digite **Criar vaga** para começar novamente.", False
