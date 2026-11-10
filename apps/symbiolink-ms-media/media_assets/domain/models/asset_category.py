from dataclasses import dataclass
from enum import Enum

AVATAR_MAX_SIDE = 400
BANNER_MAX_WIDTH = 1920
BANNER_MAX_HEIGHT = 1080


@dataclass(frozen=True)
class ImageBounds:
    width: int
    height: int


class AssetCategory(Enum):
    """What the image is for; it only decides the upper size bound."""

    AVATAR = "avatar"
    BANNER = "banner"

    @property
    def bounds(self) -> ImageBounds:
        return _BOUNDS[self]


_BOUNDS = {
    AssetCategory.AVATAR: ImageBounds(AVATAR_MAX_SIDE, AVATAR_MAX_SIDE),
    AssetCategory.BANNER: ImageBounds(BANNER_MAX_WIDTH, BANNER_MAX_HEIGHT),
}
