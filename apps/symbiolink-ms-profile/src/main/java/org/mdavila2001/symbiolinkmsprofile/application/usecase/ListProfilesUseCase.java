package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.List;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ProfileView;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ListProfilesUseCase {

    private final ProfileRepository profileRepository;

    public ListProfilesUseCase(ProfileRepository profileRepository) {
        this.profileRepository = profileRepository;
    }

    @Transactional(readOnly = true)
    public List<ProfileView> execute(UUID accountIdRaw) {
        return profileRepository.findByAccountId(new AccountId(accountIdRaw)).stream()
                .map(ProfileView::from)
                .toList();
    }
}
