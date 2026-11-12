package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.port.ProcessedEventRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.port.EntitlementsRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SyncEntitlementsUseCase {

    private final EntitlementsRepository entitlementsRepository;
    private final ProcessedEventRepository processedEventRepository;
    private final ProfileLinkQuotaEnforcer quotaEnforcer;

    @Autowired
    public SyncEntitlementsUseCase(
            EntitlementsRepository entitlementsRepository,
            ProcessedEventRepository processedEventRepository,
            ProfileLinkQuotaEnforcer quotaEnforcer) {
        this.entitlementsRepository = entitlementsRepository;
        this.processedEventRepository = processedEventRepository;
        this.quotaEnforcer = quotaEnforcer;
    }

    public SyncEntitlementsUseCase(
            EntitlementsRepository entitlementsRepository,
            ProfileRepository profileRepository,
            LinkRepository linkRepository,
            ProcessedEventRepository processedEventRepository) {
        this(entitlementsRepository, processedEventRepository, new ProfileLinkQuotaEnforcer(profileRepository, linkRepository));
    }

    @Transactional
    public void execute(UUID accountIdRaw, int maxProfiles, int maxActiveLinks) {
        execute(null, accountIdRaw, maxProfiles, maxActiveLinks);
    }

    @Transactional
    public void execute(UUID eventId, UUID accountIdRaw, int maxProfiles, int maxActiveLinks) {
        if (eventId != null && processedEventRepository.existsByEventId(eventId)) {
            return;
        }

        AccountId accountId = new AccountId(accountIdRaw);
        entitlementsRepository.findForUpdate(accountId);

        Entitlements entitlements = new Entitlements(accountId, maxProfiles, maxActiveLinks);
        entitlementsRepository.save(entitlements);

        quotaEnforcer.enforce(accountId, maxActiveLinks);

        if (eventId != null) {
            processedEventRepository.markProcessed(eventId, "plan.entitlements.changed");
        }
    }
}
