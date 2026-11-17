package org.mdavila2001.symbiolinkmsidentity.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsidentity.application.dto.AccountModerationResult;
import org.mdavila2001.symbiolinkmsidentity.domain.event.AccountModerationEvent;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.AccountNotFoundException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidAccountTransitionException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.TokenBlacklistUnavailableException;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Account;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountStatus;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Email;
import org.mdavila2001.symbiolinkmsidentity.domain.model.LoginAttempts;
import org.mdavila2001.symbiolinkmsidentity.domain.model.PasswordHash;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Role;
import org.mdavila2001.symbiolinkmsidentity.domain.port.AccountRepository;
import org.mdavila2001.symbiolinkmsidentity.domain.port.AccountSessionBlocklist;
import org.mdavila2001.symbiolinkmsidentity.domain.port.OutboxRepository;
import org.mockito.ArgumentCaptor;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.SimpleTransactionStatus;
import org.springframework.transaction.support.TransactionCallback;
import org.springframework.transaction.support.TransactionOperations;

class ReactivateAccountUseCaseTest {

    private static final Instant NOW = Instant.parse("2026-11-16T18:30:00Z");

    private final AccountRepository accounts = mock(AccountRepository.class);
    private final OutboxRepository outbox = mock(OutboxRepository.class);
    private final AccountSessionBlocklist blocklist = mock(AccountSessionBlocklist.class);
    private final TransactionOperations transactions = new TransactionOperations() {
        @Override
        public <T> T execute(TransactionCallback<T> action) {
            TransactionStatus status = new SimpleTransactionStatus();
            return action.doInTransaction(status);
        }
    };
    private final ReactivateAccountUseCase useCase =
            new ReactivateAccountUseCase(accounts, outbox, blocklist, transactions, Clock.fixed(NOW, ZoneOffset.UTC));

    private final AccountId target = AccountId.newId();

    private Account accountWithStatus(AccountStatus status) {
        return new Account(
                target,
                Email.of("user@symbiolink.io"),
                new PasswordHash("$argon2id$hash"),
                Role.ROLE_USER,
                status,
                LoginAttempts.none(),
                NOW.minusSeconds(3600));
    }

    @Test
    void reactivatesSuspendedAccountEnqueuesOutboxAndUnblocksRedis() {
        when(accounts.findByIdForUpdate(target))
                .thenReturn(Optional.of(accountWithStatus(AccountStatus.SUSPENDED)))
                .thenReturn(Optional.of(accountWithStatus(AccountStatus.ACTIVE)));

        AccountModerationResult result = useCase.execute(target);

        assertThat(result).isEqualTo(new AccountModerationResult(target, AccountStatus.ACTIVE));

        var savedCaptor = ArgumentCaptor.forClass(Account.class);
        var eventCaptor = ArgumentCaptor.forClass(AccountModerationEvent.class);
        var order = inOrder(accounts, outbox, blocklist);
        order.verify(accounts).save(savedCaptor.capture());
        order.verify(outbox).enqueue(eventCaptor.capture());
        order.verify(blocklist).unblock(target);

        assertThat(savedCaptor.getValue().status()).isEqualTo(AccountStatus.ACTIVE);
        assertThat(eventCaptor.getValue().eventType()).isEqualTo(AccountModerationEvent.REACTIVATED);
        assertThat(eventCaptor.getValue().accountId()).isEqualTo(target);
        assertThat(eventCaptor.getValue().occurredAt()).isEqualTo(NOW);
    }

    @Test
    void reactivatingAlreadyActiveAccountIsIdempotentWithoutDuplicateEvent() {
        when(accounts.findByIdForUpdate(target)).thenReturn(Optional.of(accountWithStatus(AccountStatus.ACTIVE)));

        AccountModerationResult result = useCase.execute(target);

        assertThat(result).isEqualTo(new AccountModerationResult(target, AccountStatus.ACTIVE));
        verify(accounts, never()).save(any());
        verifyNoInteractions(outbox);
        verify(blocklist).unblock(target);
    }

    @Test
    void throwsNotFoundWhenTargetAccountDoesNotExist() {
        when(accounts.findByIdForUpdate(target)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> useCase.execute(target))
                .isInstanceOf(AccountNotFoundException.class);

        verify(accounts, never()).save(any());
        verifyNoInteractions(outbox, blocklist);
    }

    @Test
    void rejectsReactivationFromPendingVerificationWithoutSideEffects() {
        when(accounts.findByIdForUpdate(target))
                .thenReturn(Optional.of(accountWithStatus(AccountStatus.PENDING_VERIFICATION)));

        assertThatThrownBy(() -> useCase.execute(target))
                .isInstanceOf(InvalidAccountTransitionException.class);

        verify(accounts, never()).save(any());
        verifyNoInteractions(outbox, blocklist);
    }

    @Test
    void propagatesRedisFailureInSecondPhaseAfterDatabaseCommit() {
        when(accounts.findByIdForUpdate(target))
                .thenReturn(Optional.of(accountWithStatus(AccountStatus.SUSPENDED)))
                .thenReturn(Optional.of(accountWithStatus(AccountStatus.ACTIVE)));
        doThrow(new TokenBlacklistUnavailableException()).when(blocklist).unblock(target);

        assertThatThrownBy(() -> useCase.execute(target))
                .isInstanceOf(TokenBlacklistUnavailableException.class);

        verify(accounts).save(any());
        verify(outbox).enqueue(any(AccountModerationEvent.class));
    }

    @Test
    void doesNotUnblockRedisWhenConcurrentSuspensionOccursBeforeSecondPhase() {
        when(accounts.findByIdForUpdate(target))
                .thenReturn(Optional.of(accountWithStatus(AccountStatus.SUSPENDED)))
                .thenReturn(Optional.of(accountWithStatus(AccountStatus.SUSPENDED)));

        useCase.execute(target);

        verify(accounts).save(any());
        verify(outbox).enqueue(any(AccountModerationEvent.class));
        verify(blocklist, never()).unblock(any());
    }
}
