from __future__ import annotations

import os
import ssl
from contextlib import contextmanager
from dataclasses import dataclass
from typing import Any, Iterator

import bcrypt
import pymysql
from pymysql.cursors import DictCursor


@dataclass(frozen=True)
class DbConfig:
    host: str
    port: int
    name: str
    user: str
    password: str
    use_ssl: bool = False

    @classmethod
    def from_env(cls) -> "DbConfig":
        ssl_raw = os.getenv("DB_SSL", "").strip().lower()
        return cls(
            host=os.getenv("DB_HOST", "localhost"),
            port=int(os.getenv("DB_PORT", "3306")),
            name=os.getenv("DB_NAME", "pi_vagas"),
            user=os.getenv("DB_USER", "root"),
            password=os.getenv("DB_PASS", ""),
            use_ssl=ssl_raw in {"1", "true", "yes", "required"},
        )


class DatabaseError(RuntimeError):
    """Erro de conexão ou operação no MySQL pi_vagas."""


class DuplicateEmpresaError(DatabaseError):
    """CNPJ ou e-mail já cadastrado na tabela empresas."""


class MySQLRepository:
    """Acesso às tabelas `empresas`, `vagas` e `chat_historico` de `backend/database/pi_vagas.sql`."""

    def __init__(self, config: DbConfig | None = None) -> None:
        self.config = config or DbConfig.from_env()

    @contextmanager
    def _connect(self) -> Iterator[pymysql.connections.Connection]:
        conn = None
        try:
            connect_kwargs: dict[str, Any] = {
                "host": self.config.host,
                "port": self.config.port,
                "user": self.config.user,
                "password": self.config.password,
                "database": self.config.name,
                "charset": "utf8mb4",
                "cursorclass": DictCursor,
                "autocommit": True,
                "connect_timeout": 5,
            }
            if self.config.use_ssl:
                connect_kwargs["ssl"] = ssl.create_default_context()
            conn = pymysql.connect(**connect_kwargs)
            yield conn
        except pymysql.MySQLError as exc:
            raise DatabaseError(f"Erro na conexão com o banco '{self.config.name}': {exc}") from exc
        finally:
            if conn is not None:
                conn.close()

    def check_health(self) -> dict[str, Any]:
        try:
            with self._connect() as conn, conn.cursor() as cur:
                cur.execute("SELECT 1 AS ok")
                cur.fetchone()
            return {
                "connected": True,
                "host": self.config.host,
                "port": self.config.port,
                "name": self.config.name,
            }
        except DatabaseError as exc:
            return {
                "connected": False,
                "host": self.config.host,
                "port": self.config.port,
                "name": self.config.name,
                "error": str(exc),
            }

    def registrar_mensagem(
        self,
        sessao_id: str,
        remetente: str,
        mensagem: str,
        intencao: str | None = None,
    ) -> None:
        try:
            with self._connect() as conn, conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO chat_historico (sessao_id, remetente, mensagem, intencao_detectada)
                    VALUES (%s, %s, %s, %s)
                    """,
                    (sessao_id[:100], remetente, mensagem, intencao[:60] if intencao else None),
                )
        except DatabaseError:
            # Não interrompe o diálogo se o banco estiver momentaneamente indisponível
            pass

    def listar_historico(self, sessao_id: str, limite: int = 50) -> list[dict[str, Any]]:
        with self._connect() as conn, conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, remetente, mensagem, intencao_detectada, criado_em
                FROM chat_historico
                WHERE sessao_id = %s
                ORDER BY id ASC
                LIMIT %s
                """,
                (sessao_id[:100], limite),
            )
            rows = list(cur.fetchall())
            for row in rows:
                if row.get("criado_em") is not None:
                    row["criado_em"] = str(row["criado_em"])
            return rows

    def criar_empresa(
        self,
        razao_social: str,
        cnpj: str,
        email: str,
        telefone: str,
        senha: str,
    ) -> int:
        senha_hash = bcrypt.hashpw(senha.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
        try:
            with self._connect() as conn, conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO empresas (razao_social, cnpj, email, telefone, senha)
                    VALUES (%s, %s, %s, %s, %s)
                    """,
                    (razao_social, cnpj, email, telefone, senha_hash),
                )
                return int(cur.lastrowid)
        except pymysql.IntegrityError as exc:
            raise DuplicateEmpresaError("CNPJ ou E-mail já cadastrado.") from exc
        except pymysql.MySQLError as exc:
            raise DatabaseError(str(exc)) from exc

    def buscar_empresa(
        self,
        email: str | None = None,
        razao_social: str | None = None,
    ) -> dict[str, Any] | None:
        with self._connect() as conn, conn.cursor() as cur:
            if email:
                cur.execute(
                    "SELECT id, razao_social, cnpj, email, telefone FROM empresas WHERE email = %s LIMIT 1",
                    (email,),
                )
                found = cur.fetchone()
                if found:
                    return dict(found)
            if razao_social:
                cur.execute(
                    "SELECT id, razao_social, cnpj, email, telefone FROM empresas WHERE razao_social = %s LIMIT 1",
                    (razao_social,),
                )
                found = cur.fetchone()
                if found:
                    return dict(found)
            return None

    def listar_vagas(
        self,
        empresa_id: int | None = None,
        modelo: str | None = None,
        status: str | None = None,
        busca: str | None = None,
        limite: int = 10,
    ) -> list[dict[str, Any]]:
        clauses: list[str] = []
        params: list[Any] = []

        if empresa_id is not None:
            clauses.append("v.empresa_id = %s")
            params.append(empresa_id)
        if modelo:
            clauses.append("v.modelo = %s")
            params.append(modelo)
        if status:
            clauses.append("v.status = %s")
            params.append(status)
        if busca:
            clauses.append("(v.titulo LIKE %s OR v.descricao LIKE %s)")
            like = f"%{busca}%"
            params.extend([like, like])

        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        sql = f"""
            SELECT v.id, v.empresa_id, v.titulo, v.modelo, v.salario, v.descricao, v.status,
                   e.razao_social AS empresa_nome
            FROM vagas v
            JOIN empresas e ON e.id = v.empresa_id
            {where_sql}
            ORDER BY v.id DESC
            LIMIT %s
        """
        params.append(limite)

        with self._connect() as conn, conn.cursor() as cur:
            cur.execute(sql, tuple(params))
            rows = list(cur.fetchall())
            for row in rows:
                if row.get("salario") is not None:
                    row["salario"] = float(row["salario"])
            return rows

    def criar_vaga(
        self,
        empresa_id: int,
        titulo: str,
        modelo: str,
        salario: float | None,
        descricao: str,
        status: str = "Aberta",
    ) -> int:
        with self._connect() as conn, conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO vagas (empresa_id, titulo, modelo, salario, descricao, status)
                VALUES (%s, %s, %s, %s, %s, %s)
                """,
                (empresa_id, titulo, modelo, salario, descricao, status),
            )
            return int(cur.lastrowid)

    def atualizar_status_vaga(self, vaga_id: int, empresa_id: int, novo_status: str) -> bool:
        with self._connect() as conn, conn.cursor() as cur:
            cur.execute(
                """
                UPDATE vagas
                SET status = %s
                WHERE id = %s AND empresa_id = %s
                """,
                (novo_status, vaga_id, empresa_id),
            )
            return cur.rowcount > 0

    def obter_resumo(self, empresa_id: int | None = None) -> dict[str, int]:
        with self._connect() as conn, conn.cursor() as cur:
            if empresa_id is not None:
                cur.execute(
                    """
                    SELECT
                        COUNT(*) AS total_vagas,
                        SUM(CASE WHEN status = 'Aberta' THEN 1 ELSE 0 END) AS abertas,
                        SUM(CASE WHEN status = 'Encerrada' THEN 1 ELSE 0 END) AS encerradas
                    FROM vagas
                    WHERE empresa_id = %s
                    """,
                    (empresa_id,),
                )
            else:
                cur.execute(
                    """
                    SELECT
                        COUNT(*) AS total_vagas,
                        SUM(CASE WHEN status = 'Aberta' THEN 1 ELSE 0 END) AS abertas,
                        SUM(CASE WHEN status = 'Encerrada' THEN 1 ELSE 0 END) AS encerradas
                    FROM vagas
                    """
                )
            vagas_row = cur.fetchone() or {}

            cur.execute("SELECT COUNT(*) AS total_empresas FROM empresas")
            emp_row = cur.fetchone() or {}

            return {
                "total_vagas": int(vagas_row.get("total_vagas") or 0),
                "abertas": int(vagas_row.get("abertas") or 0),
                "encerradas": int(vagas_row.get("encerradas") or 0),
                "total_empresas": int(emp_row.get("total_empresas") or 0),
            }
