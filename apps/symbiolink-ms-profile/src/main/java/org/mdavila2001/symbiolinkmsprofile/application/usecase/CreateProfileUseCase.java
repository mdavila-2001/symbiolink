package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.Objects;
import org.mdavila2001.symbiolinkmsprofile.application.dto.CreateProfileCommand;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ProfileView;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.EntitlementsNotReadyException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.port.EntitlementsRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CreateProfileUseCase {

    private final EntitlementsRepository entitlementsRepository;
    private final ProfileRepository profileRepository;

    public CreateProfileUseCase(
            EntitlementsRepository entitlementsRepository,
            ProfileRepository profileRepository) {
        this.entitlementsRepository = entitlementsRepository;
        this.profileRepository = profileRepository;
    }

    @Transactional
    public ProfileView execute(CreateProfileCommand command) {
        Objects.requireNonNull(command, "CreateProfileCommand must not be null");
        AccountId accountId = new AccountId(command.accountId());
        Entitlements entitlements = entitlementsRepository
                .findForUpdate(accountId)
                .orElseThrow(EntitlementsNotReadyException::new);
        long currentCount = profileRepository.countByAccountId(accountId);
        entitlements.ensureCanCreateProfile(currentCount);
        DisplayName displayName = DisplayName.ofOptional(command.displayName().orElse(null));
        Profile created = Profile.createPending(accountId, displayName);
        return ProfileView.from(profileRepository.save(created));
    }
}
