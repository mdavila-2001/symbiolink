from plans.application.dto.provision_basic_subscription_command import (
    ProvisionBasicSubscriptionCommand,
)
from plans.application.use_cases.provision_basic_subscription_use_case import (
    ProvisionBasicSubscriptionUseCase,
)
from plans.infrastructure.messaging.inbox_message_handler import InboxMessageHandler
from plans.infrastructure.messaging.retry_policy import DEFAULT_RETRY_POLICY, RetryPolicy
from plans.infrastructure.messaging.user_registered_message import parse_user_registered


class UserRegisteredMessageHandler(InboxMessageHandler[ProvisionBasicSubscriptionCommand]):
    def __init__(
        self,
        use_case: ProvisionBasicSubscriptionUseCase,
        retry_policy: RetryPolicy = DEFAULT_RETRY_POLICY,
    ) -> None:
        super().__init__(retry_policy)
        self._use_case = use_case

    def _parse(self, body: bytes) -> ProvisionBasicSubscriptionCommand:
        return parse_user_registered(body)

    def _execute(self, command: ProvisionBasicSubscriptionCommand) -> None:
        self._use_case.execute(command)
