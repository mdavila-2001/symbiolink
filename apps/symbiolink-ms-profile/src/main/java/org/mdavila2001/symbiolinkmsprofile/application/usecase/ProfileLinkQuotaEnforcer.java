package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.CustomTemplate;
import org.mdavila2001.symbiolinkmsprofile.domain.model.CustomTemplateId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileLink;
import org.mdavila2001.symbiolinkmsprofile.domain.model.TemplatePolicy;
import org.mdavila2001.symbiolinkmsprofile.domain.port.CustomTemplateRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.LinkRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.TemplatePolicyRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

@Component
public class ProfileLinkQuotaEnforcer {

    private static final long UNKNOWN_FALLBACK_VERSION = 1L;

    private final ProfileRepository profileRepository;
    private final LinkRepository linkRepository;
    private final TemplatePolicyRepository templatePolicyRepository;
    private final Optional<CustomTemplateRepository> customTemplateRepository;

    @Autowired
    public ProfileLinkQuotaEnforcer(
            ProfileRepository profileRepository,
            LinkRepository linkRepository,
            TemplatePolicyRepository templatePolicyRepository,
            CustomTemplateRepository customTemplateRepository) {
        this.profileRepository = profileRepository;
        this.linkRepository = linkRepository;
        this.templatePolicyRepository = templatePolicyRepository;
        this.customTemplateRepository = Optional.of(customTemplateRepository);
    }

    public ProfileLinkQuotaEnforcer(
            ProfileRepository profileRepository,
            LinkRepository linkRepository,
            TemplatePolicyRepository templatePolicyRepository) {
        this.profileRepository = profileRepository;
        this.linkRepository = linkRepository;
        this.templatePolicyRepository = templatePolicyRepository;
        this.customTemplateRepository = Optional.empty();
    }

    public void enforce(AccountId accountId, int maxActiveLinks) {
        enforce(new Entitlements(accountId, Entitlements.BASIC_MAX_PROFILES, maxActiveLinks));
    }

    public void enforce(Entitlements entitlements) {
        Set<CustomTemplateId> deactivatedCustomIds = enforceCustomTemplatesQuota(entitlements);
        List<Profile> profiles = profileRepository.findByAccountId(entitlements.accountId());
        for (Profile profile : profiles) {
            enforceProfileCustomization(profile, entitlements, deactivatedCustomIds);
            enforceProfileSchedules(profile.id(), entitlements);
            enforceProfileLinksQuota(profile.id(), entitlements.maxActiveLinks());
        }
    }

    private Set<CustomTemplateId> enforceCustomTemplatesQuota(Entitlements entitlements) {
        if (customTemplateRepository.isEmpty()
                || entitlements.maxCustomTemplates() == Entitlements.UNLIMITED_LINKS) {
            return Set.of();
        }
        CustomTemplateRepository repo = customTemplateRepository.orElseThrow();
        List<CustomTemplate> active = repo.findActiveByAccountIdOrderByUpdatedDesc(entitlements.accountId());
        int keepLimit = Math.max(0, entitlements.maxCustomTemplates());
        Set<CustomTemplateId> deactivatedIds = new HashSet<>();
        Instant now = Instant.now();
        for (int i = keepLimit; i < active.size(); i++) {
            CustomTemplate excess = active.get(i);
            excess.deactivate(now);
            repo.save(excess);
            deactivatedIds.add(excess.id());
        }
        return deactivatedIds;
    }

    private void enforceProfileCustomization(
            Profile profile,
            Entitlements entitlements,
            Set<CustomTemplateId> deactivatedCustomIds) {
        boolean previousBranding = profile.isHideBranding();
        String previousTheme = profile.themeId();
        Optional<CustomTemplateId> previousCustomId = profile.customTemplateId();
        TemplatePolicy policy =
                templatePolicyRepository.findByThemeId(profile.themeId())
                        .orElseGet(() -> fallbackPolicyFor(profile.themeId()));
        profile.enforceEntitlements(entitlements, policy);
        if (profile.customTemplateId().filter(deactivatedCustomIds::contains).isPresent()) {
            profile.clearCustomTemplate();
        }
        boolean changed = previousBranding != profile.isHideBranding()
                || !previousTheme.equals(profile.themeId())
                || !Objects.equals(previousCustomId, profile.customTemplateId());
        if (changed) {
            profileRepository.save(profile);
        }
    }

    private static TemplatePolicy fallbackPolicyFor(String themeId) {
        if (Profile.DEFAULT_THEME_ID.equals(themeId)) {
            return TemplatePolicy.defaultFallback();
        }
        return new TemplatePolicy(themeId, true, true, UNKNOWN_FALLBACK_VERSION);
    }

    private void enforceProfileSchedules(ProfileId profileId, Entitlements entitlements) {
        if (entitlements.scheduledLinks()) {
            return;
        }
        List<ProfileLink> allLinks = linkRepository.findByProfileId(profileId);
        for (ProfileLink link : allLinks) {
            if (link.hasSchedule()) {
                link.clearSchedule();
                linkRepository.save(link);
            }
        }
    }

    private void enforceProfileLinksQuota(ProfileId profileId, int maxActiveLinks) {
        if (maxActiveLinks == Entitlements.UNLIMITED_LINKS) {
            return;
        }
        List<ProfileLink> activeLinks = linkRepository.findActiveByProfileId(profileId);
        for (int i = maxActiveLinks; i < activeLinks.size(); i++) {
            ProfileLink excess = activeLinks.get(i);
            excess.deactivate();
            linkRepository.save(excess);
        }
    }
}
