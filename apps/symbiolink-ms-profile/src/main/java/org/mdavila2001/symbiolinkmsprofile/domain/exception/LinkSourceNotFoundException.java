package org.mdavila2001.symbiolinkmsprofile.domain.exception;

import java.util.UUID;

public class LinkSourceNotFoundException extends ProfileDomainException {

    public LinkSourceNotFoundException(UUID id) {
        super("Link source not found: " + id);
    }

    public LinkSourceNotFoundException(String code) {
        super("Link source not found or inactive: " + code);
    }
}
