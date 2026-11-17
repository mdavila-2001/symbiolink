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
import org.mdavila2001.symbiolinkmsidentity.application.dto.SuspendAccountCommand;
import org.mdavila2001.symbiolinkmsidentity.domain.event.AccountModerationEvent;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.AccountNotFoundException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.CannotSuspendSelfException;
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
import org.mdavila2001.symbiolinkmsidentity.domain.port.RefreshSessionRepository;
import org.mockito.ArgumentCaptor;

class SuspendAccountUseCaseTest {

    private static final Instant NOW = Instant.parse("2026-11-16T18:00:00Z");

    private final AccountRepository accounts = mock(AccountRepository.class);
    private final RefreshSessionRepository sessions = mock(RefreshSessionRepository.class);
    private final OutboxRepository outbox = mock(OutboxRepository.class);
    private final AccountSessionBlocklist blocklist = mock(AccountSessionBlocklist.class);
    private final SuspendAccountUseCase useCase =
            new SuspendAccountUseCase(accounts, sessions, outbox, blocklist, Clock.fixed(NOW, ZoneOffset.UTC));

    private final AccountId actor = AccountId.newId();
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
    void suspendsActiveAccountRevokesSessionsEnqueuesOutboxAndBlocksRedis() {
        when(accounts.findByIdForUpdate(target)).thenReturn(Optional.of(accountWithStatus(AccountStatus.ACTIVE)));

        AccountModerationResult result = useCase.execute(new SuspendAccountCommand(actor, target));

        assertThat(result).isEqualTo(new AccountModerationResult(target, AccountStatus.SUSPENDED));

        var savedCaptor = ArgumentCaptor.forClass(Account.class);
        var eventCaptor = ArgumentCaptor.forClass(AccountModerationEvent.class);
        var order = inOrder(accounts, sessions, outbox, blocklist);
        order.verify(accounts).save(savedCaptor.capture());
        order.verify(sessions).revokeAllActive(target, NOW);
        order.verify(outbox).enqueue(eventCaptor.capture());
        order.verify(blocklist).block(target);

        assertThat(savedCaptor.getValue().status()).isEqualTo(AccountStatus.SUSPENDED);
        assertThat(eventCaptor.getValue().eventType()).isEqualTo(AccountModerationEvent.SUSPENDED);
        assertThat(eventCaptor.getValue().accountId()).isEqualTo(target);
        assertThat(eventCaptor.getValue().occurredAt()).isEqualTo(NOW);
    }

    @Test
    void rejectsSelfSuspensionWithoutSideEffects() {
        assertThatThrownBy(() -> useCase.execute(new SuspendAccountCommand(actor, actor)))
                .isInstanceOf(CannotSuspendSelfException.class);

        verifyNoInteractions(accounts, sessions, outbox, blocklist);
    }

    @Test
    void throwsNotFoundWhenTargetAccountDoesNotExist() {
        when(accounts.findByIdForUpdate(target)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> useCase.execute(new SuspendAccountCommand(actor, target)))
                .isInstanceOf(AccountNotFoundException.class);

        verify(accounts, never()).save(any());
        verifyNoInteractions(sessions, outbox, blocklist);
    }

    @Test
    void suspendingAlreadySuspendedAccountIsIdempotentAndReassertsRedisBlock() {
        when(accounts.findByIdForUpdate(target)).thenReturn(Optional.of(accountWithStatus(AccountStatus.SUSPENDED)));

        AccountModerationResult result = useCase.execute(new SuspendAccountCommand(actor, target));

        assertThat(result).isEqualTo(new AccountModerationResult(target, AccountStatus.SUSPENDED));
        verify(accounts, never()).save(any());
        verifyNoInteractions(sessions, outbox);
        verify(blocklist).block(target);
    }

    @Test
    void rejectsSuspensionFromPendingVerificationWithoutSideEffects() {
        when(accounts.findByIdForUpdate(target))
                .thenReturn(Optional.of(accountWithStatus(AccountStatus.PENDING_VERIFICATION)));

        assertThatThrownBy(() -> useCase.execute(new SuspendAccountCommand(actor, target)))
                .isInstanceOf(InvalidAccountTransitionException.class);

        verify(accounts, never()).save(any());
        verifyNoInteractions(sessions, outbox, blocklist);
    }

    @Test
    void propagatesRedisFailureSoTransactionFailsClosed() {
        when(accounts.findByIdForUpdate(target)).thenReturn(Optional.of(accountWithStatus(AccountStatus.ACTIVE)));
        doThrow(new TokenBlacklistUnavailableException()).when(blocklist).block(target);

        assertThatThrownBy(() -> useCase.execute(new SuspendAccountCommand(actor, target)))
                .isInstanceOf(TokenBlacklistUnavailableException.class);

        verify(accounts).save(any());
        verify(sessions).revokeAllActive(target, NOW);
        verify(outbox).enqueue(any(AccountModerationEvent.class));
    }
}
