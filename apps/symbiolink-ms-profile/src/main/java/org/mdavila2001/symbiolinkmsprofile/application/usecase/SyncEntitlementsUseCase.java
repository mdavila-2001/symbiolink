package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.port.ProcessedEventRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.port.EntitlementsRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SyncEntitlementsUseCase {

    private final EntitlementsRepository entitlementsRepository;
    private final ProcessedEventRepository processedEventRepository;
    private final ProfileLinkQuotaEnforcer quotaEnforcer;

    public SyncEntitlementsUseCase(
            EntitlementsRepository entitlementsRepository,
            ProcessedEventRepository processedEventRepository,
            ProfileLinkQuotaEnforcer quotaEnforcer) {
        this.entitlementsRepository = entitlementsRepository;
        this.processedEventRepository = processedEventRepository;
        this.quotaEnforcer = quotaEnforcer;
    }

    @Transactional
    public void execute(UUID accountIdRaw, int maxProfiles, int maxActiveLinks) {
        execute(null, accountIdRaw, maxProfiles, maxActiveLinks);
    }

    @Transactional
    public void execute(UUID eventId, UUID accountIdRaw, int maxProfiles, int maxActiveLinks) {
        AccountId accountId = new AccountId(accountIdRaw);
        execute(eventId, new Entitlements(accountId, maxProfiles, maxActiveLinks));
    }

    @Transactional
    public void execute(UUID eventId, Entitlements entitlements) {
        if (eventId != null && processedEventRepository.existsByEventId(eventId)) {
            return;
        }

        entitlementsRepository.findForUpdate(entitlements.accountId());
        entitlementsRepository.save(entitlements);
        quotaEnforcer.enforce(entitlements.accountId(), entitlements.maxActiveLinks());

        if (eventId != null) {
            processedEventRepository.markProcessed(eventId, "plan.entitlements.changed");
        }
    }
}
