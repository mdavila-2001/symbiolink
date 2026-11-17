from django.core.management.base import BaseCommand

from plans.container import build_subscription_expiry_worker


def never_stop() -> bool:
    return False


class Command(BaseCommand):
    help = "Expire PAST_DUE (> grace days) and period-ended canceled subscriptions to BASICO."

    def handle(self, *args: object, **options: object) -> None:
        worker = build_subscription_expiry_worker()
        self.stdout.write("Running subscription expiry worker (Ctrl+C to stop)")
        try:
            worker.run(never_stop)
        except KeyboardInterrupt:
            self.stdout.write("Subscription expiry worker stopped")
