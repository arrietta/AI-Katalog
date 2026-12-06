import time

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from assistant.rag.index import catalog_queryset, product_document, save_index
from assistant.rag.ollama import OllamaError, embed_sync


class Command(BaseCommand):
    help = "Embeds every product with the Ollama embedding model and saves the RAG index."

    def add_arguments(self, parser):
        parser.add_argument("--batch-size", type=int, default=32)
        parser.add_argument("--cpu", action="store_true", help="Run embeddings on CPU instead of GPU")

    def handle(self, *args, batch_size, cpu, **options):
        products = list(catalog_queryset())
        if not products:
            raise CommandError("No products in the database")

        self.stdout.write(f"Embedding {len(products)} products with {settings.OLLAMA_EMBED_MODEL}…")
        started = time.monotonic()
        ids, vectors = [], []
        for start in range(0, len(products), batch_size):
            batch = products[start:start + batch_size]
            try:
                vectors += embed_sync([product_document(p) for p in batch], on_cpu=cpu)
            except OllamaError as exc:
                raise CommandError(f"{exc}\nIs Ollama running and is the model pulled? "
                                   f"`ollama pull {settings.OLLAMA_EMBED_MODEL}`")
            ids += [p.id for p in batch]
            self.stdout.write(f"  {len(ids)}/{len(products)}", ending="\r")
            self.stdout.flush()

        save_index(ids, vectors)
        self.stdout.write(self.style.SUCCESS(
            f"\nSaved {len(ids)} vectors to {settings.RAG_INDEX_PATH} in {time.monotonic() - started:.0f}s"
        ))
