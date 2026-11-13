package org.mdavila2001.symbiolinkmsprofile.domain.exception;

public class LinkLimitReachedException extends ProfileDomainException {

    private final int limit;

    public LinkLimitReachedException(int limit) {
        super("El plan no permite mas de " + limit + " enlaces activos simultaneos");
        this.limit = limit;
    }

    public int limit() {
        return limit;
    }
}
