from __future__ import annotations

import os
import secrets
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from flask import Flask, jsonify, request, session

from db import DatabaseError, DbConfig, MySQLRepository
from engine import ChatbotEngine

load_dotenv(Path(__file__).resolve().parent / ".env")


def create_app(repo: MySQLRepository | None = None) -> Flask:
    app = Flask(__name__)
    app.secret_key = os.getenv("FLASK_SECRET_KEY", "halfway-chatbot-dev-secret")

    is_vercel = bool(os.getenv("VERCEL"))
    app.config["SESSION_COOKIE_NAME"] = "halfway_chat_session"
    app.config["SESSION_COOKIE_HTTPONLY"] = True
    app.config["SESSION_COOKIE_SAMESITE"] = "None" if is_vercel else "Lax"
    app.config["SESSION_COOKIE_SECURE"] = is_vercel

    repository = repo or MySQLRepository(DbConfig.from_env())
    engine = ChatbotEngine(repository)

    def get_session_id() -> str:
        sid = session.get("sid")
        if not isinstance(sid, str) or not sid:
            sid = secrets.token_hex(16)
            session["sid"] = sid
        return sid

    @app.after_request
    def add_cors_headers(response):
        origin = request.headers.get("Origin")
        if origin:
            response.headers["Access-Control-Allow-Origin"] = origin
            response.headers["Access-Control-Allow-Credentials"] = "true"
            response.headers["Access-Control-Allow-Headers"] = "Content-Type"
            response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
            response.headers["Vary"] = "Origin"
        return response

    @app.route("/", methods=["GET"])
    def root():
        return jsonify(
            {
                "ok": True,
                "service": "halfway-chatbot-python",
                "endpoints": ["/health", "/chat", "/history", "/reset"],
            }
        )

    @app.route("/health", methods=["GET"])
    def health():
        db_status = repository.check_health()
        return jsonify(
            {
                "ok": True,
                "service": "halfway-chatbot-python",
                "database": db_status,
            }
        )

    @app.route("/chat", methods=["POST", "OPTIONS"])
    def chat():
        if request.method == "OPTIONS":
            return ("", 204)

        payload = request.get_json(silent=True) or {}
        mensagem = str(payload.get("mensagem") or "")
        contexto = payload.get("contexto") if isinstance(payload.get("contexto"), dict) else {}

        sid = get_session_id()
        estado: dict[str, Any] = dict(session.get("estado") or {})
        result = engine.processar(sid, mensagem, estado, contexto)

        session["estado"] = estado
        session.modified = True
        return jsonify(result)

    @app.route("/history", methods=["GET"])
    def history():
        sid = get_session_id()
        try:
            items = repository.listar_historico(sid)
            return jsonify({"ok": True, "sessao_id": sid, "mensagens": items})
        except DatabaseError as exc:
            return jsonify({"ok": False, "mensagens": [], "error": str(exc)}), 503

    @app.route("/reset", methods=["POST", "OPTIONS"])
    def reset():
        if request.method == "OPTIONS":
            return ("", 204)
        session.pop("estado", None)
        session.modified = True
        return jsonify({"ok": True})

    return app


app = create_app()

if __name__ == "__main__":
    host = os.getenv("CHATBOT_HOST", "127.0.0.1")
    port = int(os.getenv("CHATBOT_PORT", "5000"))
    app.run(host=host, port=port, debug=False)
