from datetime import datetime

UTC_OFFSET_SUFFIX = "+00:00"
UTC_DESIGNATOR = "Z"


def to_utc_iso(moment: datetime) -> str:
    """ISO-8601 with the `Z` designator the REST and AMQP contracts use."""
    return moment.isoformat().replace(UTC_OFFSET_SUFFIX, UTC_DESIGNATOR)
