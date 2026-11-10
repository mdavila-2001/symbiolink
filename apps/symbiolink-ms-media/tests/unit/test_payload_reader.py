import hashlib
import io

import pytest

from media_assets.application.payload_reader import CHUNK_SIZE_BYTES, read_payload
from media_assets.domain.exceptions import PayloadTooLargeException


class RecordingStream(io.BytesIO):
    def __init__(self, data: bytes) -> None:
        super().__init__(data)
        self.requested: list[int] = []

    def read(self, size: int | None = -1) -> bytes:
        self.requested.append(-1 if size is None else size)
        return super().read(size)


def test_given_multi_chunk_upload_when_read_then_digest_is_the_sha256_of_all_bytes() -> None:
    data = bytes(range(256)) * 700  # ~175 KB: three 64 KB chunks
    payload = read_payload(io.BytesIO(data), max_bytes=10 * 1024 * 1024)
    assert payload.content == data
    assert payload.digest.value == hashlib.sha256(data).hexdigest()


def test_given_a_stream_when_read_then_it_is_consumed_in_64kb_chunks_only() -> None:
    stream = RecordingStream(b"x" * (CHUNK_SIZE_BYTES * 2 + 1))
    read_payload(stream, max_bytes=CHUNK_SIZE_BYTES * 4)
    assert set(stream.requested) == {CHUNK_SIZE_BYTES}


def test_given_upload_over_the_limit_when_read_then_it_stops_before_reading_everything() -> None:
    stream = RecordingStream(b"x" * (CHUNK_SIZE_BYTES * 10))
    with pytest.raises(PayloadTooLargeException) as raised:
        read_payload(stream, max_bytes=CHUNK_SIZE_BYTES)
    assert raised.value.limit_bytes == CHUNK_SIZE_BYTES
    assert len(stream.requested) == 2


def test_given_exactly_the_limit_when_read_then_it_is_accepted() -> None:
    payload = read_payload(io.BytesIO(b"x" * 1000), max_bytes=1000)
    assert len(payload.content) == 1000
