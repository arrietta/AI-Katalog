# AI Catalog — агрегатор товаров с локальным AI-ассистентом

Каталог товаров с маркетплейсов (сейчас — Kaspi) со сравнением цен, избранным и чат-ассистентом,
который подбирает товары по описанию на естественном языке. Ассистент работает **полностью локально**:
поиск по каталогу через векторный индекс (RAG) + небольшая языковая модель в [Ollama](https://ollama.com).

| Часть | Стек |
|---|---|
| Frontend | React 18, Vite 6, Tailwind CSS 4, React Router 7, lucide-react |
| Backend | Python 3.14, Django 6.1, Django REST Framework, Channels (WebSocket), SQLite |
| AI | Ollama: `qwen3:4b-instruct-2507` (ответы) + `bge-m3` (эмбеддинги), поиск по косинусной близости в numpy |

---

## Быстрый старт

> **Подробная пошаговая инструкция для Windows с разбором частых ошибок — в [ЗАПУСК.md](ЗАПУСК.md).**

### 1. Ollama и модели

Установите Ollama: <https://ollama.com/download> (Windows — `OllamaSetup.exe`). После установки она
работает в фоне на `http://127.0.0.1:11434`. Скачайте модели:

```bash
ollama pull qwen3:4b-instruct-2507-q4_K_M
```

```bash
ollama pull bge-m3
```

### 2. Backend

```bash
cd Backend
py -3.14 -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py build_rag_index
python manage.py runserver
```

`build_rag_index` нужно запускать **после каждого обновления товаров в базе** — он пересчитывает
эмбеддинги и сохраняет индекс в `Backend/assistant/rag_index.npz` (файл не хранится в git).

Сервер: `http://127.0.0.1:8000` · админка: `/admin/` · документация API: `/swagger/`.

### 3. Frontend

```bash
cd Frontend
npm install
npm run dev
```

Откройте <http://localhost:5173>.

---

## Настройки (`Backend/.env`)

| Переменная | По умолчанию | Описание |
|---|---|---|
| `SECRET_KEY` | dev-ключ | Секретный ключ Django — **обязательно задать в продакшене** |
| `OLLAMA_URL` | `http://127.0.0.1:11434` | Адрес Ollama |
| `OLLAMA_CHAT_MODEL` | `qwen3:4b-instruct-2507-q4_K_M` | Модель для ответов |
| `OLLAMA_EMBED_MODEL` | `bge-m3` | Модель эмбеддингов (после смены — пересобрать индекс) |
| `OLLAMA_EMBED_ON_CPU` | `1` | Считать эмбеддинги запросов на CPU, чтобы видеопамять оставалась чат-модели |
| `RAG_TOP_K` | `8` | Сколько найденных товаров передаётся модели |
| `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD` | — | Почта для писем Djoser (сброс пароля) |

Frontend (`Frontend/.env`, пример — `.env.example`): `VITE_API_URL`, `VITE_WS_URL`.

### Выбор модели под железо

| Видеопамять | Рекомендуемая модель |
|---|---|
| 4 ГБ (напр. RTX 3050 Laptop) | `qwen3:4b-instruct-2507-q4_K_M` или `qwen2.5:3b` (быстрее) |
| 8 ГБ | `qwen2.5:7b` или `qwen3:8b` |
| 12+ ГБ | `qwen3:14b` |
| без GPU | `qwen2.5:3b` или `qwen3:1.7b` — будет работать на CPU, медленнее |

Смена модели — `ollama pull <модель>` и `OLLAMA_CHAT_MODEL=<модель>` в `.env`.

> **Важно:** используйте *instruct*-версии. Обычный тег `qwen3:4b` — «думающая» модель: перед ответом она
> пишет длинное рассуждение (на RTX 3050 это 1–2 минуты ожидания). Сервер умеет вырезать блок `<think>`,
> но время на него всё равно тратится.

Замеры на RTX 3050 Laptop 4 ГБ: первый токен ~1 с (≈10 с при первом запуске, пока модель грузится в
память), ответ целиком 10–15 с, ~18 токенов/с. Модель частично выгружается на CPU — это нормально.

---

## Как работает ассистент

```
Пользователь ──WebSocket──▶ ChatConsumer
                              │
                              ├─ 1. разбор запроса: бюджет «до 20 000 ₸», «от 5к»  (rag/query.py)
                              ├─ 2. эмбеддинг запроса через bge-m3                 (rag/ollama.py)
                              ├─ 3. поиск top-K товаров: косинус + совпадение слов
                              │     в названии + фильтр по цене                   (rag/index.py)
                              ├─ 4. промпт: правила + найденные товары + история
                              │     → qwen3-4b-instruct, ответ стримится по токенам (rag/pipeline.py)
                              └─ 5. из ответа извлекаются ID вида [12345678] —
                                    фронт показывает по ним карточки товаров
```

- Модель видит **только найденные товары** и обязана ссылаться на них по ID, поэтому не выдумывает
  несуществующие позиции. ID проверяются: в карточки попадают только товары из результатов поиска.
- Короткие уточнения («а подешевле?», «а в чёрном цвете?», «другие варианты») наследуют тему и бюджет
  предыдущего вопроса; «подешевле/подороже» ищет относительно цен только что показанных товаров.
- Строки ответа со ссылками на несуществующие ID удаляются на сервере, а рассуждения `<think>` скрываются.
- История чата хранится в браузере (`localStorage`); при переподключении фронт отправляет серверу
  последние сообщения, чтобы ассистент помнил контекст.

### WebSocket-протокол (`ws://127.0.0.1:8000/ws/chat/`)

Клиент → сервер:

```json
{"message": "Смарт-часы до 20 000 ₸"}
{"type": "reset"}
{"type": "restore", "history": [{"role": "user", "content": "..."}, {"role": "assistant", "content": "..."}]}
```

Сервер → клиент:

```json
{"type": "start"}
{"type": "candidates", "products": [{"id": 12345678, "name": "Смарт-часы ..."}]}
{"type": "delta", "text": "Вот "}
{"type": "done", "text": "Полный ответ с [12345678]", "product_ids": [12345678]}
{"type": "error", "message": "Локальная модель недоступна: запустите Ollama и попробуйте снова."}
```

---

## REST API (основное)

| Метод | URL | Описание |
|---|---|---|
| GET | `/catalog/products/` | Список товаров. Параметры: `search`, `sub_category`, `category`, `min_price`, `max_price`, `ordering` (`min_price`, `-min_price`, `name`, `-popularity`), `id__in`, `page`, `page_size` |
| GET | `/catalog/products/{id}/` | Товар с предложениями магазинов (отсортированы по цене) |
| GET | `/catalog/categories/` | Подкатегории, в которых есть товары, с количеством |
| GET | `/catalog/favorites/ids/?user=` | ID товаров в избранном |
| GET | `/catalog/favorites/list/?user=` | Товары в избранном |
| POST | `/catalog/favorites/toggle/` | `{"user", "product"}` → `{"liked": true/false}` |

Пользователь избранного — анонимный UUID, который фронт хранит в `localStorage` (регистрация не нужна).

---

## Структура проекта

```
Backend/
  AI_Agregator/        настройки, корневые urls, asgi (HTTP + WebSocket)
  Catalog/             модели товаров/магазинов/избранного, REST API
  assistant/
    consumers.py       WebSocket-чат
    rag/               RAG: ollama.py · index.py · query.py · pipeline.py
    management/commands/build_rag_index.py
  web/                 пользователи (Djoser + JWT)
Frontend/src/
  pages/               Home, Catalog, ProductPage, Favorites, Chat, NotFound
  components/          ProductCard, FavoriteButton, EmptyState, layout/ (Header, TabBar, Footer)
  context/             FavoritesContext — избранное с оптимистичными обновлениями
  hooks/               useChatSocket (переподключение), useDebounce, useTheme
  lib/                 api.js, format.js, assistantText.js (мини-markdown ответов), categories.js
```

## Интерфейс

- Светлая и тёмная тема (переключатель в шапке, по умолчанию — как в системе).
- Адаптивная вёрстка: на телефоне — нижняя панель навигации и фильтры в шторке.
- Фильтры каталога хранятся в URL — ссылкой на подборку можно поделиться.
- Из карточки товара можно сразу спросить ассистента о нём и об альтернативах.

## Известные ограничения

- В базе заполнены только 2 подкатегории из 8 («mobile accessories» и «Gifts») — например, смартфоны
  попали в аксессуары. Это нужно исправить в импорте данных (`assistant/JsonToSQL.py`).
- Поиск в каталоге (`search`) — по подстроке; SQLite не умеет регистронезависимо сравнивать кириллицу,
  поэтому дополнительно проверяются варианты с заглавной/строчной буквы. Ассистент ищет по смыслу и
  этим ограничением не страдает.
- Маленькая модель иногда ошибается в деталях — интерфейс напоминает проверять цену на сайте магазина.
