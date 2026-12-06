"""Minimal Ollama HTTP client (https://github.com/ollama/ollama/blob/main/docs/api.md)."""
import json

import httpx
from django.conf import settings


class OllamaError(RuntimeError):
    pass


def _embed_payload(texts, on_cpu):
    payload = {"model": settings.OLLAMA_EMBED_MODEL, "input": texts, "keep_alive": "30m"}
    if on_cpu:
        payload["options"] = {"num_gpu": 0}
    return payload


def _check(response):
    if response.status_code >= 400:
        try:
            detail = response.json().get("error", response.text)
        except ValueError:
            detail = response.text
        raise OllamaError(f"Ollama {response.status_code}: {detail}")


def embed_sync(texts, on_cpu=False, timeout=300):
    """Blocking batch embedding, used by the index-building command."""
    response = httpx.post(f"{settings.OLLAMA_URL}/api/embed", json=_embed_payload(texts, on_cpu), timeout=timeout)
    _check(response)
    return response.json()["embeddings"]


async def embed(client, texts):
    response = await client.post(
        f"{settings.OLLAMA_URL}/api/embed",
        json=_embed_payload(texts, settings.OLLAMA_EMBED_ON_CPU),
        timeout=60,
    )
    _check(response)
    return response.json()["embeddings"]


async def chat_stream(client, messages, think=False):
    """Yields text chunks of the model's reply."""
    payload = {
        "model": settings.OLLAMA_CHAT_MODEL,
        "messages": messages,
        "stream": True,
        "think": think,
        "keep_alive": "30m",
        "options": {"temperature": 0.3, "num_ctx": 4096},
    }
    async with client.stream("POST", f"{settings.OLLAMA_URL}/api/chat", json=payload, timeout=None) as response:
        if response.status_code >= 400:
            await response.aread()
            _check(response)
        async for line in response.aiter_lines():
            if not line:
                continue
            chunk = json.loads(line)
            if chunk.get("error"):
                raise OllamaError(chunk["error"])
            text = chunk.get("message", {}).get("content")
            if text:
                yield text
            if chunk.get("done"):
                break
