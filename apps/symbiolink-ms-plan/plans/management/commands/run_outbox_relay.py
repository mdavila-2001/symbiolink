from django.core.management.base import BaseCommand

from plans.container import build_amqp_event_publisher, build_outbox_relay_worker


def never_stop() -> bool:
    return False


class Command(BaseCommand):
    help = "Relay plan_infra.outbox_messages to RabbitMQ (symbiolink.events.topic), oldest first."

    def handle(self, *args: object, **options: object) -> None:
        publisher = build_amqp_event_publisher()
        worker = build_outbox_relay_worker(publisher)
        self.stdout.write("Relaying the plan outbox (Ctrl+C to stop)")
        try:
            worker.run(never_stop)
        except KeyboardInterrupt:
            self.stdout.write("Relay stopped")
        finally:
            publisher.close()
