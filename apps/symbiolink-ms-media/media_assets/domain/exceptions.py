class MediaDomainException(Exception):
    """Root of every expected failure raised by the media domain."""


class InvalidMediaPayloadException(MediaDomainException):
    """The upload is empty, corrupt or not one of the permitted image types (415 ImageRejected)."""


class PayloadTooLargeException(MediaDomainException):
    def __init__(self, limit_bytes: int) -> None:
        super().__init__(f"The upload exceeds the {limit_bytes} byte limit.")
        self.limit_bytes = limit_bytes


class StoredImageNotFoundException(MediaDomainException):
    """No stored image answers to that key (also raised for malformed keys: 404 NotFound)."""


class DuplicateMediaAssetException(MediaDomainException):
    """Another upload registered the same content for the profile first (lost race)."""
