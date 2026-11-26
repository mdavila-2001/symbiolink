from dataclasses import dataclass


@dataclass(frozen=True)
class ListAccountPlansQuery:
    raw_account_ids: tuple[str, ...]
