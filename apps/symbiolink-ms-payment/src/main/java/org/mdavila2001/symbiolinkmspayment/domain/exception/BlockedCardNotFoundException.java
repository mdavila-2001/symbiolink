package org.mdavila2001.symbiolinkmspayment.domain.exception;

public class BlockedCardNotFoundException extends RuntimeException {

    public BlockedCardNotFoundException(String id) {
        super("Blocked card not found: " + id);
    }
}
