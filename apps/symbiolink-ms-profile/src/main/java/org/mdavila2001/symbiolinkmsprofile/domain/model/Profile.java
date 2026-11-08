package org.mdavila2001.symbiolinkmsprofile.domain.model;

import java.util.Objects;
import java.util.Optional;
import org.mdavila2001.symbiolinkmsprofile.domain.state.PendingState;
import org.mdavila2001.symbiolinkmsprofile.domain.state.ProfileState;

public final class Profile {

    private final ProfileId id;
    private final AccountId accountId;
    private final DisplayName displayName;
    private Optional<Username> username;
    private ProfileState state;
    private long version;

    private Profile(ProfileId id, AccountId accountId, DisplayName displayName) {
        this.id = Objects.requireNonNull(id, "ProfileId must not be null");
        this.accountId = Objects.requireNonNull(accountId, "AccountId must not be null");
        this.displayName = Objects.requireNonNull(displayName, "DisplayName must not be null");
        this.username = Optional.empty();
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

    public void claimUsername(Username candidate) {
        Objects.requireNonNull(candidate, "Username must not be null");
        this.state = this.state.claimUsername(candidate);
        this.username = Optional.of(candidate);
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

    public ProfileStatus status() {
        return state.status();
    }

    public long version() {
        return version;
    }
}
