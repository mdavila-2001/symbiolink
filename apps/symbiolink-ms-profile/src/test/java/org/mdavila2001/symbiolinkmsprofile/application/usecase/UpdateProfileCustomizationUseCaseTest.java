package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ProfileView;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.CapabilityDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.CapabilityDeniedException.CapabilityFailure;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.port.EntitlementsRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;

class UpdateProfileCustomizationUseCaseTest {

    private ProfileRepository profileRepository;
    private EntitlementsRepository entitlementsRepository;
    private UpdateProfileCustomizationUseCase useCase;

    private UUID accountRaw;
    private AccountId accountId;
    private UUID profileRaw;
    private ProfileId profileId;

    @BeforeEach
    void setUp() {
        profileRepository = mock(ProfileRepository.class);
        entitlementsRepository = mock(EntitlementsRepository.class);
        useCase = new UpdateProfileCustomizationUseCase(profileRepository, entitlementsRepository);

        accountRaw = UUID.randomUUID();
        accountId = new AccountId(accountRaw);
        profileRaw = UUID.randomUUID();
        profileId = new ProfileId(profileRaw);
    }

    private Profile ownedProfile() {
        return Profile.restore(profileId, accountId, new DisplayName("Alice"));
    }

    @Test
    void hidesBrandingWhenPlanAllowsRemoveBranding() {
        Profile profile = ownedProfile();
        Entitlements pro = new Entitlements(accountId, "PRO", 3, -1, true, true, true, true);
        when(profileRepository.findById(profileId)).thenReturn(Optional.of(profile));
        when(entitlementsRepository.findForUpdate(accountId)).thenReturn(Optional.of(pro));
        when(profileRepository.save(profile)).thenReturn(profile);

        ProfileView view = useCase.updateHideBranding(accountRaw, profileRaw, true);

        assertThat(view.hideBranding()).isTrue();
    }

    @Test
    void rejectsHidingBrandingWhenPlanIsBasico() {
        Profile profile = ownedProfile();
        when(profileRepository.findById(profileId)).thenReturn(Optional.of(profile));
        when(entitlementsRepository.findForUpdate(accountId)).thenReturn(Optional.of(Entitlements.basicFor(accountId)));

        assertThatThrownBy(() -> useCase.updateHideBranding(accountRaw, profileRaw, true))
                .isInstanceOf(CapabilityDeniedException.class)
                .extracting("failure")
                .isEqualTo(CapabilityFailure.BRANDING_HIDE_REJECTED);

        verify(profileRepository, never()).save(profile);
    }

    @Test
    void allowsFreeThemesOnBasicoAndRejectsPremiumThemes() {
        Profile profile = ownedProfile();
        when(profileRepository.findById(profileId)).thenReturn(Optional.of(profile));
        when(entitlementsRepository.findForUpdate(accountId)).thenReturn(Optional.of(Entitlements.basicFor(accountId)));
        when(profileRepository.save(profile)).thenReturn(profile);

        ProfileView darkView = useCase.selectTemplate(accountRaw, profileRaw, "dark");
        assertThat(darkView.themeId()).isEqualTo("dark");

        assertThatThrownBy(() -> useCase.selectTemplate(accountRaw, profileRaw, "creator"))
                .isInstanceOf(CapabilityDeniedException.class)
                .extracting("failure")
                .isEqualTo(CapabilityFailure.TEMPLATE_SELECTION_REJECTED);
    }

    @Test
    void allowsPremiumThemesWhenPlanHasPremiumTemplatesCapability() {
        Profile profile = ownedProfile();
        Entitlements pro = new Entitlements(accountId, "PRO", 3, -1, true, true, true, true);
        when(profileRepository.findById(profileId)).thenReturn(Optional.of(profile));
        when(entitlementsRepository.findForUpdate(accountId)).thenReturn(Optional.of(pro));
        when(profileRepository.save(profile)).thenReturn(profile);

        ProfileView view = useCase.selectTemplate(accountRaw, profileRaw, "creator");

        assertThat(view.themeId()).isEqualTo("creator");
    }
}
