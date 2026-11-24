package org.mdavila2001.symbiolinkmsidentity.application.usecase;

import java.time.Clock;
import java.time.Instant;
import org.mdavila2001.symbiolinkmsidentity.application.dto.AccountModerationResult;
import org.mdavila2001.symbiolinkmsidentity.application.dto.SuspendAccountCommand;
import org.mdavila2001.symbiolinkmsidentity.domain.event.AccountModerationEvent;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.AccountNotFoundException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.CannotSuspendSelfException;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Account;
import org.mdavila2001.symbiolinkmsidentity.domain.port.AccountRepository;
import org.mdavila2001.symbiolinkmsidentity.domain.port.AccountSessionBlocklist;
import org.mdavila2001.symbiolinkmsidentity.domain.port.OutboxRepository;
import org.mdavila2001.symbiolinkmsidentity.domain.port.RefreshSessionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Suspends an account (ADR-017). Postgres and Redis do not share a transaction, so the order is what keeps it
 * safe: the row is locked, the status, the refresh-session revocation and the outbox event are written, and the
 * Redis block goes last, still before the commit. A Redis failure rolls everything back (fail closed). If the
 * commit itself fails after the block was written, the account stays blocked in Redis for at most one access-token
 * lifetime: a temporary denial, never an unauthorised access. Repeating the call is idempotent and re-asserts the
 * block without a second event, which repairs any half-applied attempt.
 */
@Service
public class SuspendAccountUseCase {

    private final AccountRepository accounts;
    private final RefreshSessionRepository sessions;
    private final OutboxRepository outbox;
    private final AccountSessionBlocklist blocklist;
    private final Clock clock;

    public SuspendAccountUseCase(
            AccountRepository accounts,
            RefreshSessionRepository sessions,
            OutboxRepository outbox,
            AccountSessionBlocklist blocklist,
            Clock clock) {
        this.accounts = accounts;
        this.sessions = sessions;
        this.outbox = outbox;
        this.blocklist = blocklist;
        this.clock = clock;
    }

    @Transactional
    public AccountModerationResult execute(SuspendAccountCommand command) {
        if (command.actor().equals(command.target())) {
            throw new CannotSuspendSelfException();
        }
        Account current = accounts.findByIdForUpdate(command.target()).orElseThrow(AccountNotFoundException::new);
        Account suspended = current.suspend();
        if (suspended.status() != current.status()) {
            persist(suspended, clock.instant());
        }
        blocklist.block(suspended.id());
        return new AccountModerationResult(suspended.id(), suspended.status());
    }

    private void persist(Account suspended, Instant now) {
        accounts.save(suspended);
        sessions.revokeAllActive(suspended.id(), now);
        outbox.enqueue(AccountModerationEvent.forSuspension(suspended.id(), now));
    }
}
