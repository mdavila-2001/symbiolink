package org.mdavila2001.symbiolinkmspayment.domain.exception;

import java.util.UUID;

/** Another request already created a payment with this idempotency key (lost a concurrent race). */
public class IdempotencyKeyConflictException extends RuntimeException {

    public IdempotencyKeyConflictException(UUID accountId, String idempotencyKey) {
        super("A payment already exists for account " + accountId + " and idempotency key " + idempotencyKey);
    }
}
