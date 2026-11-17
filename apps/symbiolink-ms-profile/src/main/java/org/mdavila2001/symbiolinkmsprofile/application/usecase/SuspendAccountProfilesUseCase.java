package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.port.ProcessedEventRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileStatus;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SuspendAccountProfilesUseCase {

    public static final String EVENT_TYPE = "identity.user.suspended";

    private final ProfileRepository profileRepository;
    private final ProcessedEventRepository processedEventRepository;

    public SuspendAccountProfilesUseCase(
            ProfileRepository profileRepository,
            ProcessedEventRepository processedEventRepository) {
        this.profileRepository = Objects.requireNonNull(profileRepository, "profileRepository");
        this.processedEventRepository = Objects.requireNonNull(processedEventRepository, "processedEventRepository");
    }

    @Transactional
    public void execute(UUID eventId, UUID rawAccountId) {
        Objects.requireNonNull(eventId, "eventId must not be null");
        Objects.requireNonNull(rawAccountId, "accountId must not be null");
        if (processedEventRepository.existsByEventId(eventId)) {
            return;
        }
        List<Profile> profiles = profileRepository.findByAccountId(new AccountId(rawAccountId));
        for (Profile profile : profiles) {
            if (profile.status() == ProfileStatus.ACTIVE) {
                profile.suspend();
                profileRepository.save(profile);
            }
        }
        processedEventRepository.markProcessed(eventId, EVENT_TYPE);
    }
}
