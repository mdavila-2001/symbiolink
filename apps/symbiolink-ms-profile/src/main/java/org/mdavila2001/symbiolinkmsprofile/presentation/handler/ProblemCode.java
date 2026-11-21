package org.mdavila2001.symbiolinkmsprofile.presentation.handler;

import java.net.URI;
import java.util.Locale;
import org.springframework.http.HttpStatus;

public enum ProblemCode {

    UNAUTHENTICATED(HttpStatus.UNAUTHORIZED, "Unauthenticated", "ERR_UNAUTHENTICATED_401"),
    PROFILE_QUOTA_REACHED(HttpStatus.FORBIDDEN, "Profile Limit Reached", "ERR_PROFILE_QUOTA_403"),
    LINK_QUOTA_REACHED(HttpStatus.FORBIDDEN, "Link Limit Reached", "ERR_LINK_QUOTA_403"),
    LINK_SCHEDULE_REJECTED(HttpStatus.FORBIDDEN, "Link Schedule Rejected", "ERR_LINK_SCHEDULE_REJECTED_403"),
    BRANDING_HIDE_REJECTED(HttpStatus.FORBIDDEN, "Branding Hide Rejected", "ERR_BRANDING_HIDE_REJECTED_403"),
    TEMPLATE_SELECTION_REJECTED(HttpStatus.FORBIDDEN, "Template Selection Rejected", "ERR_TEMPLATE_SELECTION_REJECTED_403"),
    CUSTOM_TEMPLATE_QUOTA_REACHED(HttpStatus.FORBIDDEN, "Custom Template Quota Reached", "ERR_CUSTOM_TEMPLATE_QUOTA_403"),
    PROFILE_ACCESS_DENIED(HttpStatus.FORBIDDEN, "Profile Access Denied", "ERR_PROFILE_ACCESS_DENIED_403"),
    FORBIDDEN(HttpStatus.FORBIDDEN, "Forbidden", "ERR_FORBIDDEN_403"),
    PROFILE_NOT_FOUND(HttpStatus.NOT_FOUND, "Profile Not Found", "ERR_PROFILE_NOT_FOUND_404"),
    CUSTOM_TEMPLATE_NOT_FOUND(HttpStatus.NOT_FOUND, "Custom Template Not Found", "ERR_CUSTOM_TEMPLATE_NOT_FOUND_404"),
    PROFILE_SUSPENDED(HttpStatus.GONE, "Profile Suspended", "ERR_PROFILE_SUSPENDED_410"),
    LINK_NOT_FOUND(HttpStatus.NOT_FOUND, "Link Not Found", "ERR_LINK_NOT_FOUND_404"),
    LINK_SOURCE_NOT_FOUND(HttpStatus.NOT_FOUND, "Link Source Not Found", "ERR_LINK_SOURCE_NOT_FOUND_404"),
    ENTITLEMENTS_NOT_READY(HttpStatus.CONFLICT, "Entitlements Not Ready", "ERR_ENTITLEMENTS_NOT_READY_409"),
    LINK_SOURCE_CONFLICT(HttpStatus.CONFLICT, "Link Source Already Exists", "ERR_LINK_SOURCE_CONFLICT_409"),
    USERNAME_TAKEN(HttpStatus.CONFLICT, "Username Already Taken", "ERR_USERNAME_TAKEN_409"),
    INVALID_STATE(HttpStatus.CONFLICT, "Invalid Profile State", "ERR_INVALID_STATE_409"),
    VALIDATION_ERROR(HttpStatus.UNPROCESSABLE_ENTITY, "Validation Error", "ERR_VALIDATION_422"),
    USERNAME_INVALID(HttpStatus.UNPROCESSABLE_ENTITY, "Invalid Username", "ERR_USERNAME_INVALID_422"),
    INTERNAL_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "Internal Server Error", "ERR_INTERNAL_500");

    private static final String ERROR_TYPE_BASE = "https://errors.symbiolink.io/v1/";

    private final HttpStatus status;
    private final String title;
    private final String code;

    ProblemCode(HttpStatus status, String title, String code) {
        this.status = status;
        this.title = title;
        this.code = code;
    }

    public HttpStatus status() {
        return status;
    }

    public String title() {
        return title;
    }

    public String code() {
        return code;
    }

    public URI typeUri() {
        String slug = title.toLowerCase(Locale.ROOT).replace(' ', '-');
        return URI.create(ERROR_TYPE_BASE + slug);
    }
}
