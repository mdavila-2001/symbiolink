package org.mdavila2001.symbiolinkmsidentity.domain.event;

import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountId;

/** identity.user.suspended / identity.user.reactivated; its eventId doubles as the outbox row id. */
public record AccountModerationEvent(UUID eventId, String eventType, AccountId accountId, Instant occurredAt) {

    public static final String SUSPENDED = "identity.user.suspended";
    public static final String REACTIVATED = "identity.user.reactivated";
    /** Value of payload.reason in Catalogo-Eventos-AMQP-RabbitMQ.md. */
    public static final String REASON = "ADMIN_MODERATION";

    public AccountModerationEvent {
        Objects.requireNonNull(eventId, "eventId");
        Objects.requireNonNull(eventType, "eventType");
        Objects.requireNonNull(accountId, "accountId");
        Objects.requireNonNull(occurredAt, "occurredAt");
    }

    public static AccountModerationEvent forSuspension(AccountId accountId, Instant occurredAt) {
        return new AccountModerationEvent(UUID.randomUUID(), SUSPENDED, accountId, occurredAt);
    }

    public static AccountModerationEvent forReactivation(AccountId accountId, Instant occurredAt) {
        return new AccountModerationEvent(UUID.randomUUID(), REACTIVATED, accountId, occurredAt);
    }
}
