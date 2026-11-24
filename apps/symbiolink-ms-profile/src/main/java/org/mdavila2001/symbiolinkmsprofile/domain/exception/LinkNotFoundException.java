package org.mdavila2001.symbiolinkmsprofile.domain.exception;

import java.util.UUID;

public class LinkNotFoundException extends ProfileDomainException {

    public LinkNotFoundException(UUID linkId) {
        super("Enlace " + linkId + " no encontrado o inactivo");
    }

    public LinkNotFoundException(String rawId) {
        super("Enlace " + rawId + " no encontrado o inactivo");
    }
}
