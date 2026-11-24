from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Final

from media_assets.domain.exceptions import StoredImageNotFoundException

_UUID: Final[str] = r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"
_SHA256_HEX: Final[str] = r"[0-9a-f]{64}"
_KEY_PATTERN: Final[re.Pattern[str]] = re.compile(rf"^{_UUID}/{_UUID}/{_SHA256_HEX}\.webp$")


@dataclass(frozen=True)
class PublicImageKey:
    """Object key of a processed image: /<account>/<profile>/<sha256>.webp (content-addressed).

    Parsing is the only way in, so no other key (traversal, other buckets' layouts, uppercase
    variants) can ever reach the storage adapter. Anything else is simply "not found".
    """

    value: str

    @classmethod
    def parse(cls, raw: str) -> PublicImageKey:
        if not _KEY_PATTERN.fullmatch(raw):
            raise StoredImageNotFoundException(raw)
        return cls(raw)

    @property
    def content_hash(self) -> str:
        return self.value.rsplit("/", 1)[-1].removesuffix(".webp")
