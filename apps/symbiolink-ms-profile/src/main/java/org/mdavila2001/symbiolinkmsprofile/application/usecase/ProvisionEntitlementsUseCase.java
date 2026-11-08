package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.Objects;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.UserRegisteredEvent;
import org.mdavila2001.symbiolinkmsprofile.application.port.ProcessedEventRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.port.EntitlementsRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProvisionEntitlementsUseCase {

    public static final String DEFAULT_EVENT_TYPE = "identity.user.registered";

    private final ProcessedEventRepository processedEventRepository;
    private final EntitlementsRepository entitlementsRepository;

    public ProvisionEntitlementsUseCase(
            ProcessedEventRepository processedEventRepository,
            EntitlementsRepository entitlementsRepository) {
        this.processedEventRepository = processedEventRepository;
        this.entitlementsRepository = entitlementsRepository;
    }

    @Transactional
    public void execute(UserRegisteredEvent event) {
        Objects.requireNonNull(event, "UserRegisteredEvent must not be null");
        UUID eventId = Objects.requireNonNull(event.eventId(), "eventId must not be null");
        UUID accountId = event.accountId()
                .orElseThrow(() -> new IllegalArgumentException("accountId must not be null"));
        if (processedEventRepository.existsByEventId(eventId)) {
            return;
        }
        processedEventRepository.markProcessed(eventId, resolveEventType(event.eventType()));
        entitlementsRepository.createIfAbsent(Entitlements.basicFor(new AccountId(accountId)));
    }

    private String resolveEventType(String rawEventType) {
        if (rawEventType == null || rawEventType.isBlank()) {
            return DEFAULT_EVENT_TYPE;
        }
        return rawEventType.trim();
    }
}
