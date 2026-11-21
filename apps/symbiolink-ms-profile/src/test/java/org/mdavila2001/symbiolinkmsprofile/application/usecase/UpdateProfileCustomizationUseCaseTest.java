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
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidAvatarUrlException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidTemplateSelectionException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.TemplatePolicy;
import org.mdavila2001.symbiolinkmsprofile.domain.port.EntitlementsRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.TemplatePolicyRepository;

class UpdateProfileCustomizationUseCaseTest {

    private ProfileRepository profileRepository;
    private EntitlementsRepository entitlementsRepository;
    private TemplatePolicyRepository templatePolicyRepository;
    private UpdateProfileCustomizationUseCase useCase;

    private UUID accountRaw;
    private AccountId accountId;
    private UUID profileRaw;
    private ProfileId profileId;

    @BeforeEach
    void setUp() {
        profileRepository = mock(ProfileRepository.class);
        entitlementsRepository = mock(EntitlementsRepository.class);
        templatePolicyRepository = mock(TemplatePolicyRepository.class);
        useCase = new UpdateProfileCustomizationUseCase(
                profileRepository, entitlementsRepository, templatePolicyRepository);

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
        when(templatePolicyRepository.findByThemeId("dark"))
                .thenReturn(Optional.of(new TemplatePolicy("dark", false, true, 1L)));
        when(templatePolicyRepository.findByThemeId("creator"))
                .thenReturn(Optional.of(new TemplatePolicy("creator", true, true, 1L)));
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
        when(templatePolicyRepository.findByThemeId("creator"))
                .thenReturn(Optional.of(new TemplatePolicy("creator", true, true, 1L)));
        when(profileRepository.save(profile)).thenReturn(profile);

        ProfileView view = useCase.selectTemplate(accountRaw, profileRaw, "creator");

        assertThat(view.themeId()).isEqualTo("creator");
    }

    @Test
    void rejectsUnknownOrInactiveTemplatesAndAllowsMinimalPermanently() {
        Profile profile = ownedProfile();
        when(profileRepository.findById(profileId)).thenReturn(Optional.of(profile));
        when(templatePolicyRepository.findByThemeId("missing")).thenReturn(Optional.empty());
        when(templatePolicyRepository.findByThemeId("retired"))
                .thenReturn(Optional.of(new TemplatePolicy("retired", false, false, 2L)));
        when(profileRepository.save(profile)).thenReturn(profile);

        assertThatThrownBy(() -> useCase.selectTemplate(accountRaw, profileRaw, "missing"))
                .isInstanceOf(InvalidTemplateSelectionException.class);
        assertThatThrownBy(() -> useCase.selectTemplate(accountRaw, profileRaw, "retired"))
                .isInstanceOf(InvalidTemplateSelectionException.class);

        ProfileView fallback = useCase.selectTemplate(accountRaw, profileRaw, "minimal");
        assertThat(fallback.themeId()).isEqualTo("minimal");
    }

    @Test
    void updatesSafeAvatarPathAndRejectsUnsafeSchemes() {
        Profile profile = ownedProfile();
        String mediaPath = "/api/v1/media/files/acc-1/prof-1/deadbeef.webp";
        when(profileRepository.findById(profileId)).thenReturn(Optional.of(profile));
        when(profileRepository.save(profile)).thenReturn(profile);

        ProfileView updated = useCase.updateAvatar(accountRaw, profileRaw, Optional.of(mediaPath));
        assertThat(updated.avatarUrl()).contains(mediaPath);

        ProfileView cleared = useCase.updateAvatar(accountRaw, profileRaw, Optional.of("   "));
        assertThat(cleared.avatarUrl()).isEmpty();

        assertThatThrownBy(() -> useCase.updateAvatar(accountRaw, profileRaw, Optional.of("javascript:alert(1)")))
                .isInstanceOf(InvalidAvatarUrlException.class);
    }

    @Test
    void rejectsCustomOrNonDefaultFreeTemplateOnBasicoPlan() {
        Profile profile = ownedProfile();
        when(profileRepository.findById(profileId)).thenReturn(Optional.of(profile));
        when(entitlementsRepository.findForUpdate(accountId))
                .thenReturn(Optional.of(Entitlements.basicFor(accountId)));
        when(templatePolicyRepository.findByThemeId("custom-free-admin"))
                .thenReturn(Optional.of(new TemplatePolicy("custom-free-admin", false, true, 1L)));

        assertThatThrownBy(() -> useCase.selectTemplate(accountRaw, profileRaw, "custom-free-admin"))
                .isInstanceOf(CapabilityDeniedException.class)
                .extracting("failure")
                .isEqualTo(CapabilityFailure.TEMPLATE_SELECTION_REJECTED);

        assertThatThrownBy(() -> useCase.assignCustomTemplate(accountRaw, profileRaw, Optional.of(UUID.randomUUID())))
                .isInstanceOf(CapabilityDeniedException.class)
                .extracting("failure")
                .isEqualTo(CapabilityFailure.CUSTOM_TEMPLATE_QUOTA_REJECTED);
    }
}
