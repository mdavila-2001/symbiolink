from types import ModuleType

MAGIC_HEAD_BYTES = 2048


def _load_magic() -> ModuleType:
    import magic

    return magic


def is_libmagic_available() -> bool:
    try:
        _load_magic()
        return True
    except (ImportError, OSError):
        return False


class LibmagicMimeDetector:
    """Real MIME type from the file signature; the client's Content-Type and extension are ignored."""

    def detect(self, head: bytes) -> str:
        magic = _load_magic()
        return str(magic.from_buffer(head[:MAGIC_HEAD_BYTES], mime=True))
