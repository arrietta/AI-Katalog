"""One assistant turn: retrieve matching products, then let the local LLM pick and explain."""
import re
import statistics

from asgiref.sync import sync_to_async
from django.conf import settings

from . import ollama
from .index import get_index
from .query import parse_price_range, strip_price

HISTORY_MESSAGES = 6
FOLLOW_UP_WORDS = 6
ID_REF_RE = re.compile(r"\[(\d{5,})\]")
CHEAPER_RE = re.compile(r"подешевл|дешевле|бюджетн|экономн", re.IGNORECASE)
PRICIER_RE = re.compile(r"подорож|дороже|получше|премиум", re.IGNORECASE)
# Phrases that only make sense as a continuation of the previous request.
FOLLOW_UP_RE = re.compile(
    r"^\s*(?:а|и|ещё|еще|тогда|а\s+если)(?!\w)|подешевл|дешевле|подорож|дороже|друг(?:ой|ие|ого|ую)|"
    r"так(?:ой|ие|ая|ое)|похож|цвет|размер|вариант|из\s+них|(?<!\w)эт(?:от|и|а|у)(?!\w)",
    re.IGNORECASE,
)

SYSTEM_PROMPT = """Ты — консультант интернет-каталога AI Catalog (Казахстан, цены в тенге ₸).
Отвечай по-русски, дружелюбно, кратко и по делу.

Правила:
- Рекомендуй ТОЛЬКО товары из списка «Найденные товары». Ничего не выдумывай.
- Товар упоминай ТОЛЬКО через его ID в квадратных скобках, например: [12345678] — интерфейс сам покажет
  название и ссылку, поэтому не переписывай название целиком.
- Выбери 1–4 самых подходящих товара: для каждого — ID, цена и коротко, почему он подходит.
- Не придумывай характеристики, которых нет в названии или описании.
- Если подходящих товаров нет — честно скажи об этом и предложи уточнить запрос.
- Не перечисляй весь список и не пиши ID без квадратных скобок.
- Для выделения можно использовать **жирный** и маркированные списки."""


CATEGORY_NAMES_RU = {
    "phone": "смартфоны",
    "power banks": "повербанки",
    "chargers": "зарядные устройства",
    "phone case": "чехлы",
    "mobile accessories": "аксессуары для телефонов",
    "smart watch": "смарт-часы",
    "phone glasses": "защитные стёкла",
    "gifts": "подарки",
}


def format_price(value):
    return "цена неизвестна" if value is None else f"{value:,.0f} ₸".replace(",", " ")


def products_context(products, min_price, max_price):
    if not products:
        return "Найденные товары: подходящих товаров в каталоге не найдено."
    lines = []
    for p in products:
        line = f"[{p['id']}] {p['name']} — {format_price(p['price'])}"
        if p["category"]:
            line += f" — категория: {CATEGORY_NAMES_RU.get(p['category'].lower(), p['category'])}"
        if p["description"]:
            line += f"\n    Описание: {p['description'].replace(chr(10), ' ')}"
        lines.append(line)
    budget = "\nБюджет в текущем запросе не указан — не упоминай бюджет из прошлых сообщений."
    if min_price or max_price:
        budget = f"\nБюджет пользователя: {format_price(min_price) if min_price else '—'} … {format_price(max_price) if max_price else '—'}"
    return "Найденные товары:\n" + "\n".join(lines) + budget


class Conversation:
    """Per-connection state of a chat."""

    def __init__(self):
        self.history = []  # [{"role": ..., "content": ...}]
        self.last_query = ""
        self.last_price_range = (None, None)
        self.last_shown_prices = []  # prices of products recommended in the previous answer

    def reset(self):
        self.__init__()

    def restore(self, history):
        """Accepts the recent dialogue kept by the browser after a reconnect."""
        if not isinstance(history, list):
            return
        self.reset()
        for item in history[-HISTORY_MESSAGES:]:
            if isinstance(item, dict) and item.get("role") in ("user", "assistant"):
                self.history.append({"role": item["role"], "content": str(item.get("content", ""))[:4000]})
        last_user = next((m["content"] for m in reversed(self.history) if m["role"] == "user"), "")
        self.last_query = last_user
        self.last_price_range = parse_price_range(last_user)

    def retrieval_query(self, message):
        """Short follow-ups ("а подешевле?") inherit the previous request's topic and budget."""
        is_follow_up = (
            bool(self.last_query) and len(message.split()) <= FOLLOW_UP_WORDS and bool(FOLLOW_UP_RE.search(message))
        )
        query = f"{self.last_query}. {message}" if is_follow_up else message
        min_price, max_price = parse_price_range(message)
        if is_follow_up and min_price is None and max_price is None:
            min_price, max_price = self.last_price_range
            # "Cheaper/pricier" means relative to what was just shown, not to the original budget.
            if self.last_shown_prices and CHEAPER_RE.search(message):
                min_price, max_price = None, statistics.median(self.last_shown_prices) - 1
            elif self.last_shown_prices and PRICIER_RE.search(message):
                min_price, max_price = statistics.median(self.last_shown_prices) + 1, None
        return query, min_price, max_price, is_follow_up


class ThinkFilter:
    """Hides <think>…</think> reasoning that some models (Qwen3, DeepSeek-R1) emit before the answer."""

    def __init__(self):
        self.buffer = ""
        self.state = "start"  # start -> thinking -> answer

    def feed(self, chunk):
        if self.state == "answer":
            return chunk
        self.buffer += chunk
        if self.state == "start":
            head = self.buffer.lstrip()
            if "<think>".startswith(head):
                return ""  # can't tell yet
            if not head.startswith("<think>"):
                self.state = "answer"
                out, self.buffer = self.buffer, ""
                return out
            self.state = "thinking"
        if "</think>" in self.buffer:
            self.state = "answer"
            out = self.buffer.split("</think>", 1)[1].lstrip()
            self.buffer = ""
            return out
        return ""


def _drop_repeated_name(line, ref_end, name):
    """After "[id]" the UI already shows the name; remove the model's copy of it ("[id] Чехол для …")."""
    rest = line[ref_end:]
    lead = re.match(r"[\s*:«\"]*", rest).end()
    words, name_words, pos = rest[lead:], name.split(), 0
    matched = 0
    for word in name_words:
        m = re.match(r"\s*" + re.escape(word), words[pos:], re.IGNORECASE)
        if not m:
            break
        pos += m.end()
        matched += 1
    if matched < 3:
        return line
    return line[:ref_end] + re.sub(r"^[\s*»\"]*", " ", words[pos:])


def clean_reply(reply, candidates_by_id):
    """Drops reasoning and any lines that reference products the model invented."""
    if "</think>" in reply:
        reply = reply.split("</think>", 1)[1]
    lines = []
    for line in reply.strip().split("\n"):
        ids = [int(m) for m in ID_REF_RE.findall(line)]
        if ids and not any(i in candidates_by_id for i in ids):
            continue
        line = ID_REF_RE.sub(lambda m: m.group(0) if int(m.group(1)) in candidates_by_id else "", line)
        line = re.sub(r"\*\*\s*(\[\d{5,}\])\s*\*\*", r"\1", line)  # **[id]** -> [id]
        for m in reversed(list(ID_REF_RE.finditer(line))):
            line = _drop_repeated_name(line, m.end(), candidates_by_id[int(m.group(1))]["name"])
        lines.append(line.rstrip())
    return re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip()


async def run_turn(conversation, client, message):
    """Async generator of events: candidates, delta..., done (see ChatConsumer for the protocol)."""
    index = await sync_to_async(get_index)()
    if index is None:
        raise ollama.OllamaError("RAG index is missing — run `python manage.py build_rag_index`")

    query, min_price, max_price, is_follow_up = conversation.retrieval_query(message)
    search_text = strip_price(query) or query
    [vector] = await ollama.embed(client, [search_text])
    candidates = index.search(vector, search_text, k=settings.RAG_TOP_K, min_price=min_price, max_price=max_price)

    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        *conversation.history[-HISTORY_MESSAGES:],
        {"role": "system", "content": products_context(candidates, min_price, max_price)},
        {"role": "user", "content": message},
    ]

    # Lets the UI turn [id] references into product names while the answer is still streaming.
    yield {"type": "candidates", "products": [{"id": p["id"], "name": p["name"]} for p in candidates]}

    reply = ""
    think = ThinkFilter()
    async for chunk in ollama.chat_stream(client, messages):
        reply += chunk
        visible = think.feed(chunk)
        if visible:
            yield {"type": "delta", "text": visible}

    candidates_by_id = {p["id"]: p for p in candidates}
    reply = clean_reply(reply, candidates_by_id)
    product_ids = []
    for match in ID_REF_RE.finditer(reply):
        pid = int(match.group(1))
        if pid not in product_ids:
            product_ids.append(pid)

    conversation.history += [{"role": "user", "content": message}, {"role": "assistant", "content": reply}]
    conversation.last_query = query if is_follow_up else message
    conversation.last_price_range = (min_price, max_price)
    conversation.last_shown_prices = [
        candidates_by_id[i]["price"] for i in product_ids if candidates_by_id[i]["price"] is not None
    ]

    yield {"type": "done", "text": reply, "product_ids": product_ids}
