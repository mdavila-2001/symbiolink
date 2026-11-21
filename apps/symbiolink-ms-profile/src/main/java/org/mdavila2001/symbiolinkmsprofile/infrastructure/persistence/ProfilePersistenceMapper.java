package org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence;

import java.time.Instant;
import java.util.Optional;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.CustomTemplateId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.DisplayName;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileCustomizationSnapshot;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileStatus;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Username;
import org.springframework.stereotype.Component;

@Component
public class ProfilePersistenceMapper {

    public ProfileJpaEntity toNewEntity(Profile profile) {
        Instant now = Instant.now();
        ProfileJpaEntity entity = new ProfileJpaEntity();
        entity.setId(profile.id().value());
        entity.setAccountId(profile.accountId().value());
        entity.setCreatedAt(now);
        applyToEntity(profile, entity, now);
        return entity;
    }

    public void applyToEntity(Profile profile, ProfileJpaEntity entity, Instant updatedAt) {
        entity.setDisplayName(profile.displayName().value());
        entity.setUsername(profile.username().map(Username::value).orElse(null));
        entity.setBio(profile.bio().orElse(null));
        entity.setAvatarUrl(profile.avatarUrl().orElse(null));
        entity.setThemeId(profile.themeId());
        entity.setCustomTemplateId(profile.customTemplateId().map(CustomTemplateId::value).orElse(null));
        entity.setHideBranding(profile.isHideBranding());
        entity.setStatus(profile.status().name());
        entity.setUpdatedAt(updatedAt);
    }

    public Profile toDomain(ProfileJpaEntity entity) {
        Optional<Username> username = Optional.ofNullable(entity.getUsername()).map(Username::of);
        ProfileStatus status = ProfileStatus.valueOf(entity.getStatus());
        long version = entity.getVersion() != null ? entity.getVersion() : 0L;
        return Profile.restore(
                        new ProfileId(entity.getId()),
                        new AccountId(entity.getAccountId()),
                        new DisplayName(entity.getDisplayName()))
                .restoreLifecycle(username, status, version)
                .restoreCustomization(new ProfileCustomizationSnapshot(
                        Optional.ofNullable(entity.getBio()),
                        Optional.ofNullable(entity.getAvatarUrl()),
                        entity.getThemeId() != null ? entity.getThemeId() : ProfileJpaEntity.DEFAULT_THEME_ID,
                        entity.isHideBranding(),
                        Optional.ofNullable(entity.getCustomTemplateId()).map(CustomTemplateId::new)));
    }

    public Entitlements toDomain(EntitlementsProjectionJpaEntity entity) {
        return new Entitlements(
                new AccountId(entity.getAccountId()),
                entity.getTier(),
                entity.getMaxProfiles(),
                entity.getMaxActiveLinks(),
                entity.isPremiumTemplates(),
                entity.isRemoveBranding(),
                entity.isScheduledLinks(),
                entity.isAdvancedAnalytics(),
                entity.getMaxCustomTemplates());
    }
}
