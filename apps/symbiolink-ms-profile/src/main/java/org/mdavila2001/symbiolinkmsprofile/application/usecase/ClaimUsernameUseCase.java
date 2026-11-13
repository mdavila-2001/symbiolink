package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.Map;
import java.util.Objects;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ClaimUsernameCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ProfileView;
import org.mdavila2001.symbiolinkmsprofile.application.port.OutboxEventRecorder;
import org.mdavila2001.symbiolinkmsprofile.application.port.OutboxEventSpec;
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

    private static final String AGGREGATE_TYPE_PROFILE = "PROFILE";
    private static final String EVENT_PROFILE_CREATED = "profile.created";

    private final ProfileRepository profileRepository;
    private final OutboxEventRecorder outboxRecorder;

    public ClaimUsernameUseCase(
            ProfileRepository profileRepository,
            OutboxEventRecorder outboxRecorder) {
        this.profileRepository = Objects.requireNonNull(profileRepository, "ProfileRepository must not be null");
        this.outboxRecorder = Objects.requireNonNull(outboxRecorder, "OutboxEventRecorder must not be null");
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

        Map<String, String> payload = Map.of(
                "profileId", saved.id().value().toString(),
                "accountId", saved.accountId().value().toString(),
                "username", username.value());
        outboxRecorder.record(new OutboxEventSpec(
                AGGREGATE_TYPE_PROFILE,
                saved.id().value().toString(),
                EVENT_PROFILE_CREATED,
                payload));

        return ProfileView.from(saved);
    }
}
