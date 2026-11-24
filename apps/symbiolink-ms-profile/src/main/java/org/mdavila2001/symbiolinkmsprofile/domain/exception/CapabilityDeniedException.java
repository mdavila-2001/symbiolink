package org.mdavila2001.symbiolinkmsprofile.domain.exception;

import java.util.Objects;

public class CapabilityDeniedException extends ProfileDomainException {

    public enum CapabilityFailure {
        LINK_SCHEDULE_REJECTED,
        BRANDING_HIDE_REJECTED,
        TEMPLATE_SELECTION_REJECTED,
        CUSTOM_TEMPLATE_QUOTA_REJECTED
    }

    private final CapabilityFailure failure;

    public CapabilityDeniedException(CapabilityFailure failure, String message) {
        super(message);
        this.failure = Objects.requireNonNull(failure, "failure must not be null");
    }

    public CapabilityFailure failure() {
        return failure;
    }
}
