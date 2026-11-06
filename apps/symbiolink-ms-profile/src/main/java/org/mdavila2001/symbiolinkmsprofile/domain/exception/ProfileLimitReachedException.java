package org.mdavila2001.symbiolinkmsprofile.domain.exception;

public final class ProfileLimitReachedException extends ProfileDomainException {

    private static final String MESSAGE_TEMPLATE =
            "Maximum number of profiles (%d) reached for current plan tier.";

    private final int maxProfiles;

    public ProfileLimitReachedException(int maxProfiles) {
        super(MESSAGE_TEMPLATE.formatted(maxProfiles));
        this.maxProfiles = maxProfiles;
    }

    public int maxProfiles() {
        return maxProfiles;
    }
}
