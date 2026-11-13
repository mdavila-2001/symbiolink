package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ProfileView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.UpdateProfileDetailsCommand;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UpdateProfileCustomizationUseCase {

    private final ProfileRepository profileRepository;

    public UpdateProfileCustomizationUseCase(ProfileRepository profileRepository) {
        this.profileRepository = profileRepository;
    }

    @Transactional
    public ProfileView updateDetails(UpdateProfileDetailsCommand command) {
        Profile profile = loadOwned(command.accountId(), command.profileId());
        profile.updateDetails(new DisplayName(command.displayName()), command.bio());
        return ProfileView.from(profileRepository.save(profile));
    }

    @Transactional
    public ProfileView updateDetails(UUID accountIdRaw, UUID profileIdRaw, String displayName, Optional<String> bio) {
        return updateDetails(new UpdateProfileDetailsCommand(accountIdRaw, profileIdRaw, displayName, bio));
    }

    @Transactional
    public ProfileView updateAvatar(UUID accountIdRaw, UUID profileIdRaw, Optional<String> avatarUrl) {
        Profile profile = loadOwned(accountIdRaw, profileIdRaw);
        profile.updateAvatar(avatarUrl);
        return ProfileView.from(profileRepository.save(profile));
    }

    @Transactional
    public ProfileView selectTemplate(UUID accountIdRaw, UUID profileIdRaw, String themeId) {
        Profile profile = loadOwned(accountIdRaw, profileIdRaw);
        profile.selectTemplate(themeId);
        return ProfileView.from(profileRepository.save(profile));
    }

    private Profile loadOwned(UUID accountIdRaw, UUID profileIdRaw) {
        ProfileId profileId = new ProfileId(profileIdRaw);
        AccountId accountId = new AccountId(accountIdRaw);
        Profile profile = profileRepository.findById(profileId)
                .orElseThrow(() -> new ProfileAccessDeniedException(accountIdRaw, profileIdRaw));
        if (!profile.accountId().equals(accountId)) {
            throw new ProfileAccessDeniedException(accountIdRaw, profileIdRaw);
        }
        return profile;
    }
}
