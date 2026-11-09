import magic

MAGIC_HEAD_BYTES = 2048


class LibmagicMimeDetector:
    """Real MIME type from the file signature; the client's Content-Type and extension are ignored."""

    def detect(self, head: bytes) -> str:
        return str(magic.from_buffer(head[:MAGIC_HEAD_BYTES], mime=True))
