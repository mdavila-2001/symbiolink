package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ProfileView;
import org.mdavila2001.symbiolinkmsprofile.application.dto.UpdateProfileDetailsCommand;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.CustomTemplateNotFoundException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.EntitlementsNotReadyException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidCustomTemplateException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidTemplateSelectionException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.CustomTemplate;
import org.mdavila2001.symbiolinkmsprofile.domain.model.CustomTemplateId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.TemplatePolicy;
import org.mdavila2001.symbiolinkmsprofile.domain.port.CustomTemplateRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.EntitlementsRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.TemplatePolicyRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UpdateProfileCustomizationUseCase {

    private final ProfileRepository profileRepository;
    private final EntitlementsRepository entitlementsRepository;
    private final TemplatePolicyRepository templatePolicyRepository;
    private final Optional<CustomTemplateRepository> customTemplateRepository;

    @Autowired
    public UpdateProfileCustomizationUseCase(
            ProfileRepository profileRepository,
            EntitlementsRepository entitlementsRepository,
            TemplatePolicyRepository templatePolicyRepository,
            CustomTemplateRepository customTemplateRepository) {
        this.profileRepository = profileRepository;
        this.entitlementsRepository = entitlementsRepository;
        this.templatePolicyRepository = templatePolicyRepository;
        this.customTemplateRepository = Optional.of(customTemplateRepository);
    }

    public UpdateProfileCustomizationUseCase(
            ProfileRepository profileRepository,
            EntitlementsRepository entitlementsRepository,
            TemplatePolicyRepository templatePolicyRepository) {
        this.profileRepository = profileRepository;
        this.entitlementsRepository = entitlementsRepository;
        this.templatePolicyRepository = templatePolicyRepository;
        this.customTemplateRepository = Optional.empty();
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
        String normalizedTheme = normalizeRequestedTheme(themeId);
        TemplatePolicy policy = resolveSelectablePolicy(normalizedTheme);
        enforceTemplatePolicy(accountIdRaw, policy);
        profile.selectTemplate(policy.themeId());
        return ProfileView.from(profileRepository.save(profile));
    }

    @Transactional
    public ProfileView assignCustomTemplate(
            UUID accountIdRaw, UUID profileIdRaw, Optional<UUID> customTemplateIdRaw) {
        Profile profile = loadOwned(accountIdRaw, profileIdRaw);
        if (customTemplateIdRaw.isEmpty()) {
            profile.clearCustomTemplate();
            return ProfileView.from(profileRepository.save(profile));
        }
        AccountId accountId = new AccountId(accountIdRaw);
        Entitlements entitlements = requireEntitlements(accountIdRaw);
        if (entitlements.maxCustomTemplates() == 0) {
            entitlements.ensureCanCreateCustomTemplate(0);
        }
        UUID requestedId = customTemplateIdRaw.orElseThrow();
        CustomTemplate template = customTemplateRepository
                .flatMap(repo -> repo.findByIdAndAccountId(new CustomTemplateId(requestedId), accountId))
                .orElseThrow(() -> new CustomTemplateNotFoundException(requestedId));
        if (!template.isActive()) {
            throw new InvalidCustomTemplateException("Custom template is inactive due to plan quota.");
        }
        profile.assignCustomTemplate(template.id(), template.baseTemplateId());
        return ProfileView.from(profileRepository.save(profile));
    }

    private static String normalizeRequestedTheme(String themeId) {
        if (themeId == null || themeId.isBlank()) {
            throw new InvalidTemplateSelectionException("Template themeId is required.");
        }
        return themeId.trim().toLowerCase(Locale.ROOT);
    }

    private TemplatePolicy resolveSelectablePolicy(String normalizedTheme) {
        if (Profile.DEFAULT_THEME_ID.equals(normalizedTheme)) {
            return TemplatePolicy.defaultFallback();
        }
        return templatePolicyRepository.findByThemeId(normalizedTheme)
                .orElseThrow(() -> new InvalidTemplateSelectionException(
                        "Unknown or unavailable template: " + normalizedTheme));
    }

    private void enforceTemplatePolicy(UUID accountIdRaw, TemplatePolicy policy) {
        if (!policy.active()) {
            throw new InvalidTemplateSelectionException(
                    "Template '" + policy.themeId() + "' is inactive or unavailable.");
        }
        if (policy.isPremium() || !Profile.isFreeDefaultTheme(policy.themeId())) {
            requireEntitlements(accountIdRaw).ensureCanUseCatalogTemplate(policy.themeId(), policy);
        }
    }

    @Transactional
    public ProfileView updateHideBranding(UUID accountIdRaw, UUID profileIdRaw, boolean hideBranding) {
        Profile profile = loadOwned(accountIdRaw, profileIdRaw);
        if (hideBranding) {
            requireEntitlements(accountIdRaw).ensureCanRemoveBranding();
        }
        profile.updateHideBranding(hideBranding);
        return ProfileView.from(profileRepository.save(profile));
    }

    private Entitlements requireEntitlements(UUID accountIdRaw) {
        return entitlementsRepository.findForUpdate(new AccountId(accountIdRaw))
                .orElseThrow(EntitlementsNotReadyException::new);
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
