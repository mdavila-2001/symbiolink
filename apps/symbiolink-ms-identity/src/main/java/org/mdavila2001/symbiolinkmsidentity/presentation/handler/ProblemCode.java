package org.mdavila2001.symbiolinkmsidentity.presentation.handler;

import java.util.Locale;
import org.springframework.http.HttpStatus;

/** RFC 9457 problem catalogue of ms-identity: HTTP status, title and stable machine-readable code. */
public enum ProblemCode {
    EMAIL_ALREADY_EXISTS(HttpStatus.CONFLICT, "Email Already Exists", "ERR_EMAIL_ALREADY_EXISTS_409"),
    INVALID_CREDENTIALS(HttpStatus.UNAUTHORIZED, "Invalid Credentials", "ERR_INVALID_CREDENTIALS_401"),
    INVALID_REFRESH_TOKEN(HttpStatus.UNAUTHORIZED, "Invalid Refresh Token", "ERR_INVALID_REFRESH_TOKEN_401"),
    UNAUTHENTICATED(HttpStatus.UNAUTHORIZED, "Unauthenticated", "ERR_UNAUTHENTICATED_401"),
    ACCOUNT_SUSPENDED(HttpStatus.FORBIDDEN, "Account Suspended", "ERR_ACCOUNT_SUSPENDED_403"),
    ACCOUNT_PENDING_VERIFICATION(
            HttpStatus.FORBIDDEN, "Account Pending Verification", "ERR_ACCOUNT_PENDING_VERIFICATION_403"),
    FORBIDDEN(HttpStatus.FORBIDDEN, "Forbidden", "ERR_FORBIDDEN_403"),
    NOT_FOUND(HttpStatus.NOT_FOUND, "Not Found", "ERR_NOT_FOUND_404"),
    ACCOUNT_NOT_FOUND(HttpStatus.NOT_FOUND, "Account Not Found", "ERR_ACCOUNT_NOT_FOUND_404"),
    CANNOT_SUSPEND_SELF(HttpStatus.CONFLICT, "Cannot Suspend Self", "ERR_CANNOT_SUSPEND_SELF_409"),
    INVALID_ACCOUNT_TRANSITION(
            HttpStatus.CONFLICT, "Invalid Account Transition", "ERR_INVALID_ACCOUNT_TRANSITION_409"),
    VALIDATION_ERROR(HttpStatus.UNPROCESSABLE_CONTENT, "Validation Error", "ERR_VALIDATION_422"),
    WEAK_PASSWORD(HttpStatus.UNPROCESSABLE_CONTENT, "Weak Password", "ERR_WEAK_PASSWORD_422"),
    ACCOUNT_LOCKED(HttpStatus.LOCKED, "Account Locked", "ERR_ACCOUNT_LOCKED_423"),
    INTERNAL_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "Internal Error", "ERR_INTERNAL_500"),
    SESSION_STORE_UNAVAILABLE(
            HttpStatus.SERVICE_UNAVAILABLE, "Session Store Unavailable", "ERR_SESSION_STORE_UNAVAILABLE_503");

    private static final String TYPE_BASE_URI = "https://errors.symbiolink.io/v1/";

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

    public String typeUri() {
        return TYPE_BASE_URI + title.toLowerCase(Locale.ROOT).replace(' ', '-');
    }
}
