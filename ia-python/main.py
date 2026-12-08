"""Microserviço de apoio pedagógico do GIEducation.

A API recebe apenas o contexto da atividade e tentativas anonimizadas.
Não envie nome, e-mail, telefone, escola ou outros dados pessoais para este serviço.
"""

import asyncio
import logging
import os
import secrets
from pathlib import Path
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

ROOT_ENV = Path(__file__).resolve().parents[1] / ".env"
load_dotenv(ROOT_ENV if ROOT_ENV.exists() else None)
load_dotenv()

logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
logger = logging.getLogger("gieducation-ia")

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash").strip()
SERVICE_TOKEN = os.getenv("AI_SERVICE_TOKEN", os.getenv("SERVICE_TOKEN", "")).strip()
if os.getenv("NODE_ENV") == "production" and not SERVICE_TOKEN:
    raise RuntimeError("Produção exige AI_SERVICE_TOKEN para proteger o serviço interno.")

app = FastAPI(
    title="GIEducation — IA e Diagnóstico Pedagógico",
    version="2.0.0",
    description="Dicas pedagógicas sem gabarito e resumo de tentativas anonimizadas.",
    docs_url="/docs" if os.getenv("ENABLE_API_DOCS", "false" if os.getenv("NODE_ENV") == "production" else "true").lower() == "true" else None,
)

allowed_origins = [
    item.strip()
    for item in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
    if item.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "X-Service-Token"],
)


class DicaRequest(BaseModel):
    disciplina: str = Field(min_length=2, max_length=80)
    enunciado: str = Field(min_length=2, max_length=500)
    resposta_aluno: str = Field(min_length=1, max_length=500)
    explicacao_base: str = Field(min_length=2, max_length=500)


class DiagnosticoRequest(BaseModel):
    aluno: Dict[str, Any] = Field(default_factory=dict)
    tentativas: List[Dict[str, Any]] = Field(default_factory=list, max_length=100)


def verificar_token(x_service_token: Optional[str] = Header(default=None)) -> None:
    """Protege os endpoints internos quando AI_SERVICE_TOKEN estiver configurado."""
    if SERVICE_TOKEN and not secrets.compare_digest(x_service_token or "", SERVICE_TOKEN):
        raise HTTPException(status_code=401, detail="Token de serviço inválido.")


def dica_de_fallback(base: str) -> str:
    primeira_frase = (base or "").split(".")[0].strip()
    if len(primeira_frase) > 180:
        primeira_frase = primeira_frase[:177].rstrip() + "..."
    if not primeira_frase:
        primeira_frase = "Volte ao conceito principal e observe o que a pergunta está pedindo."
    return (
        f"Boa tentativa! Releia esta pista: {primeira_frase}. "
        "Explique com suas palavras o caminho que você usaria para resolver."
    )


def chamar_gemini_sync(prompt: str) -> Optional[str]:
    if not GEMINI_API_KEY:
        return None
    try:
        from google import genai
        from google.genai import types

        with genai.Client(api_key=GEMINI_API_KEY, http_options=types.HttpOptions(timeout=10000)) as client:
            response = client.models.generate_content(
                model=GEMINI_MODEL,
                contents=prompt,
                config=types.GenerateContentConfig(
                    temperature=0.35,
                    max_output_tokens=180,
                    system_instruction=(
                        "Você é um tutor pedagógico cuidadoso para crianças e adolescentes. "
                        "Nunca revele gabaritos, letras de alternativas ou respostas finais. "
                        "Não solicite nem repita dados pessoais."
                    ),
                ),
            )
            text = (response.text or "").strip()
            return text or None
    except Exception:
        logger.warning("Falha ao consultar o Gemini; usando a orientação de referência.")
        return None


@app.get("/health")
def health() -> Dict[str, Any]:
    return {
        "status": "ok",
        "servico": "gieducation-ia",
        "gemini_ativo": bool(GEMINI_API_KEY),
        "modelo": GEMINI_MODEL if GEMINI_API_KEY else None,
        "autenticacao_interna": bool(SERVICE_TOKEN),
    }


@app.post("/ia/dica", dependencies=[Depends(verificar_token)])
async def gerar_dica_pedagogica(req: DicaRequest) -> Dict[str, Any]:
    """Gera uma dica curta, sem criar atividade e sem revelar o gabarito."""
    prompt = f"""
Disciplina: {req.disciplina}
Atividade ou tema: {req.enunciado}
Dúvida ou raciocínio relatado pelo estudante: {req.resposta_aluno}
Orientação pedagógica de referência: {req.explicacao_base}

Escreva em português brasileiro, com palavras simples, acolhedoras e adequadas
 ao Ensino Fundamental. Responda em no máximo duas frases. Ajude o estudante a
pensar no próximo passo, usando a orientação de referência. Não diga qual é a
alternativa correta, não forneça o resultado final e não invente outro exercício.
""".strip()

    try:
        generated = await asyncio.wait_for(asyncio.to_thread(chamar_gemini_sync, prompt), timeout=12)
    except asyncio.TimeoutError:
        generated = None
    if generated:
        return {"dica": generated, "ia_usada": True, "modelo": GEMINI_MODEL}

    return {
        "dica": dica_de_fallback(req.explicacao_base),
        "ia_usada": False,
        "modelo": None,
    }


@app.post("/ia/diagnostico", dependencies=[Depends(verificar_token)])
def gerar_diagnostico_professor(req: DiagnosticoRequest) -> Dict[str, Any]:
    """Resume as tentativas recebidas; não é uma avaliação pedagógica formal."""
    tentativas = req.tentativas[:100]
    total = len(tentativas)
    erros = [item for item in tentativas if not bool(item.get("acertou"))]
    acertos = total - len(erros)

    contagem_erros: Dict[str, int] = {}
    for item in erros:
        topico = str(item.get("topicoTitulo") or item.get("tituloAtividade") or "Geral")[:120]
        contagem_erros[topico] = contagem_erros.get(topico, 0) + 1

    gargalo = (
        max(contagem_erros.items(), key=lambda pair: pair[1])[0]
        if contagem_erros
        else "Nenhum gargalo crítico identificado"
    )

    serie = str(req.aluno.get("serie") or "Ensino Fundamental")[:40]
    resumo = (
        f"Estudante do {serie} registrou {total} resposta(s): "
        f"{acertos} acerto(s) e {len(erros)} tentativa(s) para revisar."
    )
    recomendacao = "Ainda não há tentativas neste recorte. Comece por uma atividade do mapa." if not total else (
        f"Retomar brevemente o conceito de '{gargalo}' com um exemplo concreto antes da próxima atividade."
        if contagem_erros
        else "Não há erros registrados neste recorte. Pode-se manter a prática e avançar gradualmente."
    )

    return {
        "resumo_executivo": resumo,
        "gargalo_principal": gargalo,
        "recomendacao_professor": recomendacao,
        "taxa_acerto": round((acertos / total) * 100, 1) if total else 0,
        "total_tentativas": total,
        "total_acertos": acertos,
        "total_revisoes": len(erros),
        "aviso": "Resumo automático de apoio; não substitui avaliação pedagógica humana.",
    }
