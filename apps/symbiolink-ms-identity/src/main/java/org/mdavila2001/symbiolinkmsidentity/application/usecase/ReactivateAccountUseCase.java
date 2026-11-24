package org.mdavila2001.symbiolinkmsidentity.application.usecase;

import java.time.Clock;
import org.mdavila2001.symbiolinkmsidentity.application.dto.AccountModerationResult;
import org.mdavila2001.symbiolinkmsidentity.domain.event.AccountModerationEvent;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.AccountNotFoundException;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Account;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountStatus;
import org.mdavila2001.symbiolinkmsidentity.domain.port.AccountRepository;
import org.mdavila2001.symbiolinkmsidentity.domain.port.AccountSessionBlocklist;
import org.mdavila2001.symbiolinkmsidentity.domain.port.OutboxRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionOperations;

/**
 * Reactivates an account (ADR-017). Here the safe order is the opposite of suspension: the Redis block may only be
 * lifted once ACTIVE is committed, otherwise a failed commit would let tokens issued before the suspension work
 * again while Postgres still says SUSPENDED. So it runs in two transactions: (1) lock the row, set ACTIVE and
 * queue the event, commit; (2) lock the row again and, only if it is still ACTIVE, delete the key. The second lock
 * serialises the delete against a concurrent suspension, which would otherwise be able to have its fresh block
 * removed by a late delete. If the delete fails the account is ACTIVE in the database but still blocked in Redis
 * for at most one access-token lifetime (a temporary denial); repeating the call lifts it, with no second event.
 */
@Service
public class ReactivateAccountUseCase {

    private final AccountRepository accounts;
    private final OutboxRepository outbox;
    private final AccountSessionBlocklist blocklist;
    private final TransactionOperations transactions;
    private final Clock clock;

    public ReactivateAccountUseCase(
            AccountRepository accounts,
            OutboxRepository outbox,
            AccountSessionBlocklist blocklist,
            TransactionOperations transactions,
            Clock clock) {
        this.accounts = accounts;
        this.outbox = outbox;
        this.blocklist = blocklist;
        this.transactions = transactions;
        this.clock = clock;
    }

    public AccountModerationResult execute(AccountId target) {
        transactions.executeWithoutResult(status -> reactivateInDatabase(target));
        transactions.executeWithoutResult(status -> liftBlockIfStillActive(target));
        return new AccountModerationResult(target, AccountStatus.ACTIVE);
    }

    private void reactivateInDatabase(AccountId target) {
        Account current = accounts.findByIdForUpdate(target).orElseThrow(AccountNotFoundException::new);
        Account reactivated = current.reactivate();
        if (reactivated.status() != current.status()) {
            accounts.save(reactivated);
            outbox.enqueue(AccountModerationEvent.forReactivation(target, clock.instant()));
        }
    }

    private void liftBlockIfStillActive(AccountId target) {
        Account locked = accounts.findByIdForUpdate(target).orElseThrow(AccountNotFoundException::new);
        if (locked.status() == AccountStatus.ACTIVE) {
            blocklist.unblock(target);
        }
    }
}
