package org.mdavila2001.symbiolinkmsidentity.domain.exception;

public final class EventPublishFailedException extends IdentityDomainException {

    public EventPublishFailedException(String reason) {
        super("The event could not be published: " + reason);
    }
}
