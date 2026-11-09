import io
import re

from PIL import Image

FRAME_COLORS = [(255, 0, 0), (0, 255, 0), (0, 0, 255)]
ANMF_DURATION_OFFSET = 8 + 12  # chunk header (tag + size) then X, Y, W, H (3 bytes each)


def image_bytes(fmt: str, size: tuple[int, int] = (64, 48), mode: str = "RGB", **save: object) -> bytes:
    """A real encoded image, so detection and conversion run against genuine signatures."""
    buffer = io.BytesIO()
    Image.new(mode, size, (200, 30, 30, 128) if mode == "RGBA" else (200, 30, 30)).save(
        buffer, format=fmt, **save
    )
    return buffer.getvalue()


def animated_gif(frames: int = 3, size: tuple[int, int] = (80, 60), loop: int = 3) -> bytes:
    images = [Image.new("RGB", size, FRAME_COLORS[i % len(FRAME_COLORS)]) for i in range(frames)]
    buffer = io.BytesIO()
    durations = [50 + 30 * i for i in range(frames)]
    images[0].save(
        buffer, format="GIF", save_all=True, append_images=images[1:], duration=durations, loop=loop
    )
    return buffer.getvalue()


def webp_frame_durations(webp: bytes) -> list[int]:
    """Per-frame durations (ms) read from the ANMF chunks; Pillow does not expose them on read."""
    return [
        int.from_bytes(webp[m.start() + ANMF_DURATION_OFFSET : m.start() + ANMF_DURATION_OFFSET + 3], "little")
        for m in re.finditer(b"ANMF", webp)
    ]
