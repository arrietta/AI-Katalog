import json
import logging

import httpx
from channels.generic.websocket import AsyncWebsocketConsumer

from .rag.ollama import OllamaError
from .rag.pipeline import Conversation, run_turn

logger = logging.getLogger(__name__)

MAX_MESSAGE_LENGTH = 2000


class ChatConsumer(AsyncWebsocketConsumer):
    """
    Client -> server: {"message": "..."}, {"type": "reset"},
                      {"type": "restore", "history": [{"role", "content"}]} (dialogue saved in the browser)
    Server -> client: {"type": "start"}, {"type": "candidates", "products": [{"id", "name"}]},
                      {"type": "delta", "text"}, {"type": "done", "text", "product_ids"},
                      {"type": "error", "message"}
    """

    async def connect(self):
        self.conversation = Conversation()
        self.client = httpx.AsyncClient()
        self.busy = False
        await self.accept()

    async def disconnect(self, code):
        await self.client.aclose()

    async def send_json(self, data):
        await self.send(text_data=json.dumps(data, ensure_ascii=False))

    async def receive(self, text_data=None, bytes_data=None):
        try:
            data = json.loads(text_data or "{}")
        except json.JSONDecodeError:
            return

        if data.get("type") == "reset":
            self.conversation.reset()
            return
        if data.get("type") == "restore":
            self.conversation.restore(data.get("history"))
            return

        message = str(data.get("message", "")).strip()[:MAX_MESSAGE_LENGTH]
        if not message or self.busy:
            return

        self.busy = True
        await self.send_json({"type": "start"})
        try:
            async for event in run_turn(self.conversation, self.client, message):
                await self.send_json(event)
        except (OllamaError, httpx.HTTPError) as exc:
            logger.warning("Assistant unavailable: %s", exc)
            await self.send_json({"type": "error", "message": self.error_text(exc)})
        except Exception:
            logger.exception("Assistant turn failed")
            await self.send_json({"type": "error", "message": "Что-то пошло не так. Попробуйте ещё раз."})
        finally:
            self.busy = False

    @staticmethod
    def error_text(exc):
        if isinstance(exc, httpx.ConnectError):
            return "Локальная модель недоступна: запустите Ollama и попробуйте снова."
        text = str(exc)
        if "index is missing" in text:
            return "Индекс товаров не построен. Выполните: python manage.py build_rag_index"
        if "not found" in text and "model" in text:
            return f"Модель не скачана. {text}"
        return "Ассистент временно недоступен. Попробуйте ещё раз."
