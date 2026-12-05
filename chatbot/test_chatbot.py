from __future__ import annotations

import unittest
from typing import Any

from app import create_app
from db import DuplicateEmpresaError


class InMemoryRepo:
    """Repositório em memória com o mesmo contrato de MySQLRepository para testes unitários."""

    def __init__(self) -> None:
        self.empresas: list[dict[str, Any]] = []
        self.vagas: list[dict[str, Any]] = []
        self.historico: list[dict[str, Any]] = []

    def check_health(self) -> dict[str, Any]:
        return {"connected": True, "host": "localhost", "port": 3306, "name": "pi_vagas"}

    def registrar_mensagem(
        self,
        sessao_id: str,
        remetente: str,
        mensagem: str,
        intencao: str | None = None,
    ) -> None:
        self.historico.append(
            {
                "id": len(self.historico) + 1,
                "sessao_id": sessao_id,
                "remetente": remetente,
                "mensagem": mensagem,
                "intencao_detectada": intencao,
            }
        )

    def listar_historico(self, sessao_id: str, limite: int = 50) -> list[dict[str, Any]]:
        return [h for h in self.historico if h["sessao_id"] == sessao_id][:limite]

    def criar_empresa(
        self,
        razao_social: str,
        cnpj: str,
        email: str,
        telefone: str,
        senha: str,
    ) -> int:
        for e in self.empresas:
            if e["cnpj"] == cnpj or e["email"].lower() == email.lower():
                raise DuplicateEmpresaError("CNPJ ou E-mail já cadastrado.")
        emp_id = len(self.empresas) + 1
        self.empresas.append(
            {
                "id": emp_id,
                "razao_social": razao_social,
                "cnpj": cnpj,
                "email": email,
                "telefone": telefone,
                "senha": senha,
            }
        )
        return emp_id

    def buscar_empresa(
        self,
        email: str | None = None,
        razao_social: str | None = None,
    ) -> dict[str, Any] | None:
        for e in self.empresas:
            if email and e["email"].lower() == email.lower():
                return e
            if razao_social and e["razao_social"].lower() == razao_social.lower():
                return e
        return None

    def listar_vagas(
        self,
        empresa_id: int | None = None,
        modelo: str | None = None,
        status: str | None = None,
        busca: str | None = None,
        limite: int = 10,
    ) -> list[dict[str, Any]]:
        result = []
        for v in reversed(self.vagas):
            if empresa_id is not None and v["empresa_id"] != empresa_id:
                continue
            if modelo and v["modelo"] != modelo:
                continue
            if status and v["status"] != status:
                continue
            if busca and busca.lower() not in (v["titulo"] + " " + v["descricao"]).lower():
                continue
            result.append(v)
        return result[:limite]

    def criar_vaga(
        self,
        empresa_id: int,
        titulo: str,
        modelo: str,
        salario: float | None,
        descricao: str,
        status: str = "Aberta",
    ) -> int:
        vaga_id = len(self.vagas) + 1
        self.vagas.append(
            {
                "id": vaga_id,
                "empresa_id": empresa_id,
                "titulo": titulo,
                "modelo": modelo,
                "salario": salario,
                "descricao": descricao,
                "status": status,
            }
        )
        return vaga_id

    def atualizar_status_vaga(self, vaga_id: int, empresa_id: int, novo_status: str) -> bool:
        for v in self.vagas:
            if v["id"] == vaga_id and v["empresa_id"] == empresa_id:
                v["status"] = novo_status
                return True
        return False

    def obter_resumo(self, empresa_id: int | None = None) -> dict[str, int]:
        vagas = [v for v in self.vagas if empresa_id is None or v["empresa_id"] == empresa_id]
        return {
            "total_vagas": len(vagas),
            "abertas": sum(1 for v in vagas if v["status"] == "Aberta"),
            "encerradas": sum(1 for v in vagas if v["status"] == "Encerrada"),
            "total_empresas": len(self.empresas),
        }


class ChatbotTests(unittest.TestCase):
    def setUp(self) -> None:
        self.repo = InMemoryRepo()
        self.app = create_app(repo=self.repo)  # type: ignore[arg-type]
        self.client = self.app.test_client()

    def _chat(self, mensagem: str, contexto: dict[str, Any] | None = None) -> dict[str, Any]:
        resp = self.client.post(
            "/chat",
            json={"mensagem": mensagem, "contexto": contexto or {}},
        )
        self.assertEqual(resp.status_code, 200)
        return resp.get_json()

    def test_health(self) -> None:
        resp = self.client.get("/health")
        self.assertEqual(resp.status_code, 200)
        data = resp.get_json()
        self.assertTrue(data["ok"])
        self.assertTrue(data["database"]["connected"])

    def test_fluxo_cadastro_empresa_completo(self) -> None:
        r1 = self._chat("Tech Recife Ltda")
        self.assertIn("CNPJ", r1["resposta"])

        r_bad_cnpj = self._chat("12345")
        self.assertIn("14 dígitos", r_bad_cnpj["resposta"])

        r2 = self._chat("12345678000190")
        self.assertIn("12.345.678/0001-90", r2["resposta"])

        r3 = self._chat("contato@techrecife.com.br")
        self.assertIn("telefone", r3["resposta"].lower())

        r4 = self._chat("(81) 99999-8888")
        self.assertIn("senha", r4["resposta"].lower())

        r5 = self._chat("segredo123")
        self.assertIsNotNone(r5["preencherFormulario"])
        self.assertEqual(r5["preencherFormulario"]["cnpj"], "12.345.678/0001-90")
        self.assertFalse(r5["cadastroConcluido"])

        r6 = self._chat("Confirmar")
        self.assertTrue(r6["cadastroConcluido"])
        self.assertEqual(len(self.repo.empresas), 1)
        self.assertEqual(self.repo.empresas[0]["email"], "contato@techrecife.com.br")

        # Histórico registrado
        hist = self.client.get("/history").get_json()
        self.assertTrue(hist["ok"])
        self.assertGreaterEqual(len(hist["mensagens"]), 12)

    def test_fluxo_vagas_autenticado(self) -> None:
        self.repo.criar_empresa(
            "Tech Recife Ltda",
            "12.345.678/0001-90",
            "contato@techrecife.com.br",
            "(81) 99999-8888",
            "segredo123",
        )
        ctx = {
            "autenticado": True,
            "empresa_email": "contato@techrecife.com.br",
            "empresa_razao_social": "Tech Recife Ltda",
        }

        r1 = self._chat("Criar vaga", ctx)
        self.assertIn("título", r1["resposta"].lower())

        r2 = self._chat("Desenvolvedor Python Júnior", ctx)
        self.assertIn("modelo", r2["resposta"].lower())

        r3 = self._chat("Remoto", ctx)
        self.assertIn("salário", r3["resposta"].lower())

        r4 = self._chat("4500,50", ctx)
        self.assertIn("descrição", r4["resposta"].lower())

        r5 = self._chat("Python, Flask e MySQL", ctx)
        self.assertIn("Confirmar", r5["resposta"])

        r6 = self._chat("Confirmar", ctx)
        self.assertTrue(r6["vagasAtualizadas"])
        self.assertEqual(len(self.repo.vagas), 1)
        self.assertEqual(self.repo.vagas[0]["salario"], 4500.5)

        r_list = self._chat("Minhas vagas", ctx)
        self.assertIn("Desenvolvedor Python Júnior", r_list["resposta"])

        r_close = self._chat("Encerrar vaga #1", ctx)
        self.assertTrue(r_close["vagasAtualizadas"])
        self.assertEqual(self.repo.vagas[0]["status"], "Encerrada")

        r_reopen = self._chat("Reabrir vaga #1", ctx)
        self.assertTrue(r_reopen["vagasAtualizadas"])
        self.assertEqual(self.repo.vagas[0]["status"], "Aberta")

        r_stats = self._chat("Resumo", ctx)
        self.assertIn("Vagas abertas: **1**", r_stats["resposta"])


if __name__ == "__main__":
    unittest.main()
