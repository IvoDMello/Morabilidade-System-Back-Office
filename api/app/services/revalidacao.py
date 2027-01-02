"""Revalidação on-demand do site público (Next.js ISR).

Ao criar/editar/excluir um imóvel, o back-office avisa o site para refazer o
cache da página afetada na hora, sem esperar o ISR expirar. É best-effort:
qualquer falha é registrada e engolida, nunca quebra a operação principal.
"""
import logging

import httpx

from app.config import settings

logger = logging.getLogger(__name__)


def revalidar_imovel(codigo: str | None = None) -> None:
    """Dispara POST {SITE_URL}/api/revalidate. Silencioso se mal configurado."""
    secret = settings.site_revalidate_secret
    if not secret or not settings.site_url:
        logger.warning("Revalidação do site desligada: falta SITE_REVALIDATE_SECRET ou SITE_URL")
        return

    url = settings.site_url.rstrip("/") + "/api/revalidate"
    try:
        # follow_redirects: o apex (morabilidade.com) faz 307 -> www; sem isso o
        # POST pararia no redirect e a revalidação nunca rodaria.
        resposta = httpx.post(
            url,
            headers={"x-revalidate-secret": secret},
            json={"codigo": codigo} if codigo else {},
            timeout=5.0,
            follow_redirects=True,
        )
        # Sem isso, segredo divergente (401) passava despercebido e o site
        # seguia com o cache antigo.
        if not resposta.is_success:
            logger.warning(
                "Site recusou a revalidação de %s: HTTP %s em %s",
                codigo, resposta.status_code, resposta.url,
            )
    except Exception as exc:  # rede/timeout/etc, não pode derrubar o save
        logger.warning("Falha ao revalidar site para %s: %s", codigo, exc)
