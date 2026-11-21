package org.mdavila2001.symbiolinkmsprofile.domain.exception;

public class DuplicateLinkSourceException extends ProfileDomainException {

    public DuplicateLinkSourceException(String code) {
        super("Link source code already exists: " + code);
    }
}
