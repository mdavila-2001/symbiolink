package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.Objects;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ClaimUsernameCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ProfileView;
import org.mdavila2001.symbiolinkmsprofile.application.port.OutboxRecord;
import org.mdavila2001.symbiolinkmsprofile.application.port.ProfileOutboxService;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.UsernameAlreadyTakenException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Username;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ClaimUsernameUseCase {

    private final ProfileRepository profileRepository;
    private final ProfileOutboxService outboxService;

    public ClaimUsernameUseCase(ProfileRepository profileRepository) {
        this(profileRepository, record -> {});
    }

    @Autowired
    public ClaimUsernameUseCase(
            ProfileRepository profileRepository,
            ProfileOutboxService outboxService) {
        this.profileRepository = Objects.requireNonNull(profileRepository, "ProfileRepository must not be null");
        this.outboxService = Objects.requireNonNull(outboxService, "ProfileOutboxService must not be null");
    }

    @Transactional
    public ProfileView execute(ClaimUsernameCommand command) {
        Objects.requireNonNull(command, "ClaimUsernameCommand must not be null");

        ProfileId profileId = new ProfileId(command.profileId());
        AccountId accountId = new AccountId(command.accountId());
        Username username = Username.of(command.rawUsername());

        Profile profile = profileRepository
                .findByIdAndAccountId(profileId, accountId)
                .orElseThrow(() -> new ProfileAccessDeniedException(command.accountId(), command.profileId()));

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
        outboxService.recordEvent(new OutboxRecord("PROFILE", saved.id().value().toString(), "profile.created", payload));

        return ProfileView.from(saved);
    }
}
