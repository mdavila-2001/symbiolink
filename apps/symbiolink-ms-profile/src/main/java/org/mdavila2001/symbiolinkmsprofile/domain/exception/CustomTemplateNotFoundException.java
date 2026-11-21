package org.mdavila2001.symbiolinkmsprofile.domain.exception;

import java.util.UUID;

public class CustomTemplateNotFoundException extends ProfileDomainException {

    public CustomTemplateNotFoundException(UUID customTemplateId) {
        super("Custom template not found: " + customTemplateId);
    }
}
