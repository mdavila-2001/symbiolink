package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.Objects;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ClaimUsernameCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ProfileView;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.UsernameAlreadyTakenException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Username;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ClaimUsernameUseCase {

    private final ProfileRepository profileRepository;
    private final org.mdavila2001.symbiolinkmsprofile.application.port.ProfileOutboxService outboxService;

    public ClaimUsernameUseCase(ProfileRepository profileRepository) {
        this(profileRepository, (aggType, aggId, eventType, payload) -> {});
    }

    public ClaimUsernameUseCase(
            ProfileRepository profileRepository,
            org.mdavila2001.symbiolinkmsprofile.application.port.ProfileOutboxService outboxService) {
        this.profileRepository = profileRepository;
        this.outboxService = outboxService != null ? outboxService : (aggType, aggId, eventType, payload) -> {};
    }

    @Transactional
    public ProfileView execute(ClaimUsernameCommand command) {
        Objects.requireNonNull(command, "ClaimUsernameCommand must not be null");
        Username username = Username.of(command.rawUsername());
        Profile profile = profileRepository
                .findByIdAndAccountId(
                        new ProfileId(command.profileId()),
                        new AccountId(command.accountId()))
                .orElseThrow(ProfileAccessDeniedException::new);
        if (profileRepository.existsByUsername(username)) {
            throw new UsernameAlreadyTakenException(username);
        }
        profile.claimUsername(username);
        Profile saved = profileRepository.save(profile);

        String payload = String.format(
                "{\"profileId\":\"%s\",\"accountId\":\"%s\",\"username\":\"%s\"}",
                saved.id().value(),
                saved.accountId().value(),
                username.value());
        outboxService.recordEvent("PROFILE", saved.id().value().toString(), "profile.created", payload);

        return ProfileView.from(saved);
    }
}
