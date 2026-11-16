from django.core.management.base import BaseCommand

from plans.container import build_payment_result_consumer


class Command(BaseCommand):
    help = (
        "Consume plan.payment-result.queue: payment.succeeded moves the account to the paid plan, "
        "payment.failed leaves it PAST_DUE (idempotent inbox)."
    )

    def handle(self, *args: object, **options: object) -> None:
        consumer = build_payment_result_consumer()
        self.stdout.write("Consuming plan.payment-result.queue (Ctrl+C to stop)")
        try:
            consumer.run()
        except KeyboardInterrupt:
            self.stdout.write("Consumer stopped")
