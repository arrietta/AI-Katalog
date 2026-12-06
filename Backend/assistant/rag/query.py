"""Extracting structured constraints (price range) from a free-form Russian query."""
import re

_NUMBER = r"(\d[\d\s.,]*\d|\d)\s*(к(?!\w)|k(?!\w)|тыс\w*|млн\w*)?"
_MAX_WORDS = r"до|не\s+дороже|(?<!не\s)дешевле|максимум|макс\.?|не\s+более|в\s+пределах|бюджет(?:ом)?"
_MIN_WORDS = r"от|(?<!не\s)дороже|не\s+дешевле|минимум|не\s+менее"

_MAX_RE = re.compile(rf"(?<!\w)(?:{_MAX_WORDS})\s*{_NUMBER}", re.IGNORECASE)
_MIN_RE = re.compile(rf"(?<!\w)(?:{_MIN_WORDS})\s*{_NUMBER}", re.IGNORECASE)
_WORD_RE = re.compile(r"[\w-]+", re.UNICODE)


def _to_number(digits, suffix):
    value = float(re.sub(r"[\s,]", "", digits).rstrip("."))
    suffix = (suffix or "").lower()
    if suffix.startswith(("к", "k", "тыс")):
        value *= 1_000
    elif suffix.startswith("млн"):
        value *= 1_000_000
    return value


def parse_price_range(text):
    """Returns (min_price, max_price); either may be None.

    Numbers below 100 without a multiplier are ignored ("до 2 лет", "от 5 штук").
    """
    def find(regex):
        for match in regex.finditer(text):
            value = _to_number(match.group(1), match.group(2))
            if value >= 100:
                return value
        return None

    return find(_MIN_RE), find(_MAX_RE)


def keywords(text):
    """Lower-cased tokens worth matching literally against product names (models, brands, sizes)."""
    return {w.lower() for w in _WORD_RE.findall(text) if len(w) >= 3 or any(c.isdigit() for c in w)}


def strip_price(text):
    """Removes budget phrases so numbers like "20 000" don't match "20000 мАч" in product names."""
    text = _MAX_RE.sub(" ", text)
    text = _MIN_RE.sub(" ", text)
    text = re.sub(r"₸|(?<!\w)(?:тг|тенге)(?!\w)", " ", text, flags=re.IGNORECASE)
    return re.sub(r"\s+", " ", text).strip()
