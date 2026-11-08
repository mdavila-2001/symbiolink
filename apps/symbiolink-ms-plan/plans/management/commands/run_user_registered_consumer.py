from django.core.management.base import BaseCommand

from plans.container import build_user_registered_consumer


class Command(BaseCommand):
    help = "Consume plan.user-registered.queue and provision BASICO subscriptions (idempotent inbox)."

    def handle(self, *args: object, **options: object) -> None:
        consumer = build_user_registered_consumer()
        self.stdout.write("Consuming plan.user-registered.queue (Ctrl+C to stop)")
        try:
            consumer.run()
        except KeyboardInterrupt:
            self.stdout.write("Consumer stopped")
