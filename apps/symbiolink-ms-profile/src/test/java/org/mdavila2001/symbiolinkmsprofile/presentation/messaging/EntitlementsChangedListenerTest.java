package org.mdavila2001.symbiolinkmsprofile.presentation.messaging;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.dto.EntitlementsChangedEvent;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.SyncEntitlementsUseCase;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.springframework.amqp.AmqpRejectAndDontRequeueException;

class EntitlementsChangedListenerTest {

    private SyncEntitlementsUseCase syncEntitlementsUseCase;
    private EntitlementsChangedListener listener;

    @BeforeEach
    void setUp() {
        syncEntitlementsUseCase = mock(SyncEntitlementsUseCase.class);
        listener = new EntitlementsChangedListener(syncEntitlementsUseCase);
    }

    @Test
    void doesNotInventRandomEventIdWhenNull() {
        EntitlementsChangedEvent missingId = new EntitlementsChangedEvent(
                null,
                "plan.entitlements.changed",
                null,
                null,
                new EntitlementsChangedEvent.Payload(UUID.randomUUID(), "PRO", 3, -1),
                null,
                null,
                null,
                null);

        assertThat(missingId.resolvedEventId()).isEmpty();
        assertThat(missingId.hasRequiredIdentifiers()).isFalse();
    }

    @Test
    void routesIncompleteOrMissingQuotasEventToDeadLetterQueue() {
        EntitlementsChangedEvent missingEventId = new EntitlementsChangedEvent(
                null,
                "plan.entitlements.changed",
                null,
                null,
                new EntitlementsChangedEvent.Payload(UUID.randomUUID(), "PRO", 3, -1),
                null,
                null,
                null,
                null);
        EntitlementsChangedEvent missingQuotas = new EntitlementsChangedEvent(
                UUID.randomUUID(),
                "plan.entitlements.changed",
                null,
                null,
                new EntitlementsChangedEvent.Payload(UUID.randomUUID(), "PRO", null, null),
                null,
                null,
                null,
                null);

        assertThatThrownBy(() -> listener.onEntitlementsChanged(null))
                .isInstanceOf(AmqpRejectAndDontRequeueException.class);
        assertThatThrownBy(() -> listener.onEntitlementsChanged(missingEventId))
                .isInstanceOf(AmqpRejectAndDontRequeueException.class);
        assertThatThrownBy(() -> listener.onEntitlementsChanged(missingQuotas))
                .isInstanceOf(AmqpRejectAndDontRequeueException.class);

        verifyNoInteractions(syncEntitlementsUseCase);
    }

    @Test
    void delegatesCompleteEventWithProCapabilitiesToSyncEntitlementsUseCase() {
        UUID eventId = UUID.randomUUID();
        UUID accountId = UUID.randomUUID();
        EntitlementsChangedEvent valid = new EntitlementsChangedEvent(
                eventId,
                "plan.entitlements.changed",
                accountId.toString(),
                "2026-11-13T00:00:00Z",
                new EntitlementsChangedEvent.Payload(
                        accountId, "PRO", 3, -1, true, true, true, true),
                null,
                null,
                null,
                null);

        listener.onEntitlementsChanged(valid);

        // The event predates the custom design quota: PRO keeps its tier default (1) instead of dropping to 0.
        Entitlements expected = new Entitlements(
                new AccountId(accountId), "PRO", 3, -1, true, true, true, true, 1);
        verify(syncEntitlementsUseCase).execute(eventId, expected);
    }

    @Test
    void forwardsUltraMaxCustomTemplatesQuotaToSyncEntitlementsUseCase() {
        UUID eventId = UUID.randomUUID();
        UUID accountId = UUID.randomUUID();
        EntitlementsChangedEvent ultraEvent = new EntitlementsChangedEvent(
                eventId,
                "plan.entitlements.changed",
                accountId.toString(),
                "2026-11-20T00:00:00Z",
                new EntitlementsChangedEvent.Payload(
                        accountId, "ULTRA", 20, -1, true, true, true, true, 5),
                null,
                null,
                null,
                null);

        listener.onEntitlementsChanged(ultraEvent);

        Entitlements expected = new Entitlements(
                new AccountId(accountId), "ULTRA", 20, -1, true, true, true, true, 5);
        verify(syncEntitlementsUseCase).execute(eventId, expected);
    }
}
