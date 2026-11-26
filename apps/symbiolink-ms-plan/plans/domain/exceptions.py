from plans.domain.models.identifiers import AccountId
from plans.domain.models.plan_tier import PlanTier


class PlanDomainException(Exception):
    """Root of every expected failure raised by the plan domain."""


class SubscriptionNotReadyException(PlanDomainException):
    def __init__(self, account_id: AccountId) -> None:
        super().__init__(f"Subscription for account {account_id} has not been provisioned yet.")
        self.account_id = account_id


class PlanDefinitionNotFoundException(PlanDomainException):
    def __init__(self, tier: PlanTier) -> None:
        super().__init__(f"Plan definition '{tier}' does not exist.")
        self.tier = tier


class UnknownPlanTierException(PlanDomainException):
    def __init__(self, raw_tier: str) -> None:
        super().__init__(f"Unknown plan tier '{raw_tier}'.")
        self.raw_tier = raw_tier


class UnsupportedPlanTierException(PlanDomainException):
    def __init__(self, tier: PlanTier) -> None:
        super().__init__(f"No entitlement strategy registered for tier '{tier}'.")
        self.tier = tier


class IncompletePlanStrategyRegistryException(PlanDomainException):
    def __init__(self, missing: frozenset[PlanTier]) -> None:
        names = ", ".join(sorted(tier.value for tier in missing))
        super().__init__(f"Strategy registry is missing tiers: {names}.")
        self.missing = missing


class DuplicatePlanStrategyException(PlanDomainException):
    def __init__(self, tier: PlanTier) -> None:
        super().__init__(f"More than one strategy registered for tier '{tier}'.")
        self.tier = tier


class InvalidPlanTransitionException(PlanDomainException):
    def __init__(self, current: PlanTier, target: PlanTier) -> None:
        super().__init__(f"Cannot move a '{current}' subscription to '{target}'.")
        self.current = current
        self.target = target


class EventPublishFailedException(PlanDomainException):
    def __init__(self, reason: str) -> None:
        super().__init__(f"The broker did not accept the event: {reason}")


class InvalidQuotaLimitException(PlanDomainException):
    def __init__(self, value: int) -> None:
        super().__init__(f"Quota limit must not be negative, got {value}.")
        self.value = value


class InvalidBillingPeriodException(PlanDomainException):
    def __init__(self) -> None:
        super().__init__("Billing period must not end before it starts.")


class InvalidAccountIdentifierException(PlanDomainException):
    def __init__(self, raw_id: str) -> None:
        super().__init__(f"Invalid account UUID '{raw_id}'.")
        self.raw_id = raw_id


class TooManyAccountIdsException(PlanDomainException):
    def __init__(self, received: int, maximum: int) -> None:
        super().__init__(f"At most {maximum} account ids per request; received {received}.")
        self.received = received
        self.maximum = maximum
