from plans.application.dto.apply_payment_result_command import ApplyPaymentResultCommand
from plans.application.use_cases.apply_payment_result_use_case import ApplyPaymentResultUseCase
from plans.infrastructure.messaging.inbox_message_handler import InboxMessageHandler
from plans.infrastructure.messaging.payment_result_message import parse_payment_result
from plans.infrastructure.messaging.retry_policy import DEFAULT_RETRY_POLICY, RetryPolicy


class PaymentResultMessageHandler(InboxMessageHandler[ApplyPaymentResultCommand]):
    def __init__(
        self,
        use_case: ApplyPaymentResultUseCase,
        retry_policy: RetryPolicy = DEFAULT_RETRY_POLICY,
    ) -> None:
        super().__init__(retry_policy)
        self._use_case = use_case

    def _parse(self, body: bytes) -> ApplyPaymentResultCommand:
        return parse_payment_result(body)

    def _execute(self, command: ApplyPaymentResultCommand) -> None:
        self._use_case.execute(command)
