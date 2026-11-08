package org.mdavila2001.symbiolinkmsidentity.domain.event;

import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Account;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Email;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Role;

/** identity.user.registered; its eventId doubles as the outbox row id and the AMQP message id. */
public record UserRegisteredEvent(UUID eventId, AccountId accountId, Email email, Role role, Instant occurredAt) {

    public static final String EVENT_TYPE = "identity.user.registered";
    public static final String AGGREGATE_TYPE = "Account";

    public UserRegisteredEvent {
        Objects.requireNonNull(eventId, "eventId");
        Objects.requireNonNull(accountId, "accountId");
        Objects.requireNonNull(email, "email");
        Objects.requireNonNull(role, "role");
        Objects.requireNonNull(occurredAt, "occurredAt");
    }

    public static UserRegisteredEvent about(Account account, Instant occurredAt) {
        return new UserRegisteredEvent(
                UUID.randomUUID(), account.id(), account.email(), account.role(), occurredAt);
    }
}
