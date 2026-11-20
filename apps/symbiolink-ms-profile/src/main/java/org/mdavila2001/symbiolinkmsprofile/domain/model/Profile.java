package org.mdavila2001.symbiolinkmsprofile.domain.model;

import java.util.Objects;
import java.util.Optional;
import org.mdavila2001.symbiolinkmsprofile.domain.state.PendingState;
import org.mdavila2001.symbiolinkmsprofile.domain.state.ProfileState;

public final class Profile {

    public static final String DEFAULT_THEME_ID = "minimal";

    private final ProfileId id;
    private final AccountId accountId;
    private DisplayName displayName;
    private Optional<Username> username;
    private Optional<String> bio;
    private Optional<String> avatarUrl;
    private String themeId;
    private boolean hideBranding;
    private ProfileState state;
    private long version;

    private Profile(ProfileId id, AccountId accountId, DisplayName displayName) {
        this.id = Objects.requireNonNull(id, "ProfileId must not be null");
        this.accountId = Objects.requireNonNull(accountId, "AccountId must not be null");
        this.displayName = Objects.requireNonNull(displayName, "DisplayName must not be null");
        this.username = Optional.empty();
        this.bio = Optional.empty();
        this.avatarUrl = Optional.empty();
        this.themeId = "minimal";
        this.hideBranding = false;
        this.state = new PendingState();
        this.version = 0L;
    }

    public static Profile createPending(AccountId accountId, DisplayName displayName) {
        return new Profile(ProfileId.newId(), accountId, displayName);
    }

    public static Profile restore(ProfileId id, AccountId accountId, DisplayName displayName) {
        return new Profile(id, accountId, displayName);
    }

    public Profile restoreLifecycle(
            Optional<Username> restoredUsername,
            ProfileStatus restoredStatus,
            long restoredVersion) {
        this.username = Objects.requireNonNull(restoredUsername, "restoredUsername must not be null");
        this.state = Objects.requireNonNull(restoredStatus, "restoredStatus must not be null").toState();
        this.version = restoredVersion;
        return this;
    }

    public Profile restoreCustomization(ProfileCustomizationSnapshot snapshot) {
        Objects.requireNonNull(snapshot, "snapshot must not be null");
        this.bio = Objects.requireNonNull(snapshot.bio(), "restoredBio must not be null");
        this.avatarUrl = Objects.requireNonNull(snapshot.avatarUrl(), "restoredAvatarUrl must not be null");
        this.themeId = Objects.requireNonNull(snapshot.themeId(), "restoredThemeId must not be null");
        this.hideBranding = snapshot.hideBranding();
        return this;
    }

    public Profile restoreCustomization(
            Optional<String> restoredBio,
            Optional<String> restoredAvatarUrl,
            String restoredThemeId,
            boolean restoredHideBranding) {
        return restoreCustomization(new ProfileCustomizationSnapshot(
                restoredBio, restoredAvatarUrl, restoredThemeId, restoredHideBranding));
    }

    public void updateDetails(DisplayName newDisplayName, Optional<String> newBio) {
        this.displayName = Objects.requireNonNull(newDisplayName, "DisplayName must not be null");
        this.bio = Objects.requireNonNull(newBio, "Bio must not be null");
    }

    public void updateAvatar(Optional<String> newAvatarUrl) {
        Objects.requireNonNull(newAvatarUrl, "AvatarUrl must not be null");
        this.avatarUrl = AvatarUrl.ofOptional(newAvatarUrl).map(AvatarUrl::value);
    }

    public void selectTemplate(String newThemeId) {
        this.themeId = Objects.requireNonNull(newThemeId, "ThemeId must not be null");
    }

    public void updateHideBranding(boolean hideBranding) {
        this.hideBranding = hideBranding;
    }

    public void enforceEntitlements(Entitlements entitlements, TemplatePolicy currentThemePolicy) {
        Objects.requireNonNull(entitlements, "entitlements must not be null");
        Objects.requireNonNull(currentThemePolicy, "currentThemePolicy must not be null");
        if (!entitlements.removeBranding()) {
            this.hideBranding = false;
        }
        if (!entitlements.premiumTemplates()
                && !DEFAULT_THEME_ID.equals(this.themeId)
                && currentThemePolicy.requiresPremiumReset()) {
            this.themeId = DEFAULT_THEME_ID;
        }
    }

    public void claimUsername(Username candidate) {
        Objects.requireNonNull(candidate, "Username must not be null");
        this.state = this.state.claimUsername(candidate);
        this.username = Optional.of(candidate);
    }

    public void suspend() {
        this.state = this.state.suspend();
    }

    public void reactivate() {
        this.state = this.state.reactivate();
    }

    public ProfileId id() {
        return id;
    }

    public AccountId accountId() {
        return accountId;
    }

    public DisplayName displayName() {
        return displayName;
    }

    public Optional<Username> username() {
        return username;
    }

    public Optional<String> bio() {
        return bio;
    }

    public Optional<String> avatarUrl() {
        return avatarUrl;
    }

    public String themeId() {
        return themeId;
    }

    public boolean isHideBranding() {
        return hideBranding;
    }

    public ProfileStatus status() {
        return state.status();
    }

    public long version() {
        return version;
    }
}
