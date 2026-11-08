package org.mdavila2001.symbiolinkmsidentity.domain.state;

/** State pattern: what an account in a given lifecycle status may do. */
public interface AccountState {

    /** @throws org.mdavila2001.symbiolinkmsidentity.domain.exception.IdentityDomainException when it may not */
    void ensureCanAuthenticate();
}
