package org.mdavila2001.symbiolinkmsidentity.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsidentity.application.dto.AccountRegisteredResult;
import org.mdavila2001.symbiolinkmsidentity.application.dto.RegisterAccountCommand;
import org.mdavila2001.symbiolinkmsidentity.domain.event.UserRegisteredEvent;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.EmailAlreadyExistsException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidEmailException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.WeakPasswordException;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Account;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountStatus;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Email;
import org.mdavila2001.symbiolinkmsidentity.domain.model.PasswordHash;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Role;
import org.mdavila2001.symbiolinkmsidentity.domain.port.AccountRepository;
import org.mdavila2001.symbiolinkmsidentity.domain.port.OutboxRepository;
import org.mdavila2001.symbiolinkmsidentity.domain.port.PasswordHasher;
import org.mockito.ArgumentCaptor;

class RegisterAccountUseCaseTest {

    private static final Instant NOW = Instant.parse("2026-11-07T12:00:00Z");
    private static final PasswordHash HASH = new PasswordHash("$argon2id$hashed");

    private final AccountRepository accounts = mock(AccountRepository.class);
    private final PasswordHasher hasher = mock(PasswordHasher.class);
    private final OutboxRepository outbox = mock(OutboxRepository.class);
    private final RegisterAccountUseCase useCase =
            new RegisterAccountUseCase(accounts, hasher, outbox, Clock.fixed(NOW, ZoneOffset.UTC));

    private void accountsEchoSavedAccount() {
        when(accounts.save(any(Account.class))).thenAnswer(call -> call.getArgument(0));
        when(hasher.hash("s3cret-pass")).thenReturn(HASH);
    }

    @Test
    void savesAHashedActiveUserAndQueuesTheEventAfterwards() {
        accountsEchoSavedAccount();

        AccountRegisteredResult result = useCase.execute(new RegisterAccountCommand("  New@User.io ", "s3cret-pass"));

        ArgumentCaptor<Account> saved = ArgumentCaptor.forClass(Account.class);
        var order = inOrder(accounts, outbox);
        order.verify(accounts).save(saved.capture());
        order.verify(outbox).enqueue(any(UserRegisteredEvent.class));
        assertThat(saved.getValue().email()).isEqualTo(Email.of("new@user.io"));
        assertThat(saved.getValue().passwordHash()).isEqualTo(HASH);
        assertThat(saved.getValue().role()).isEqualTo(Role.ROLE_USER);
        assertThat(saved.getValue().status()).isEqualTo(AccountStatus.ACTIVE);
        assertThat(result.accountId()).isEqualTo(saved.getValue().id());
    }

    @Test
    void theQueuedEventDescribesTheSavedAccount() {
        accountsEchoSavedAccount();

        AccountRegisteredResult result = useCase.execute(new RegisterAccountCommand("new@user.io", "s3cret-pass"));

        ArgumentCaptor<UserRegisteredEvent> event = ArgumentCaptor.forClass(UserRegisteredEvent.class);
        verify(outbox).enqueue(event.capture());
        assertThat(event.getValue().accountId()).isEqualTo(result.accountId());
        assertThat(event.getValue().email()).isEqualTo(result.email());
        assertThat(event.getValue().role()).isEqualTo(Role.ROLE_USER);
        assertThat(event.getValue().occurredAt()).isEqualTo(NOW);
    }

    @Test
    void anExistingEmailSavesNothingAndQueuesNothing() {
        when(accounts.existsByEmail(Email.of("taken@user.io"))).thenReturn(true);

        assertThatThrownBy(() -> useCase.execute(new RegisterAccountCommand("TAKEN@user.io", "s3cret-pass")))
                .isInstanceOf(EmailAlreadyExistsException.class);

        verify(accounts, never()).save(any());
        verify(outbox, never()).enqueue(any(UserRegisteredEvent.class));
    }

    @Test
    void aWeakPasswordIsRejectedBeforeHashing() {
        assertThatThrownBy(() -> useCase.execute(new RegisterAccountCommand("new@user.io", "short")))
                .isInstanceOf(WeakPasswordException.class);

        verify(hasher, never()).hash(any());
        verify(accounts, never()).save(any());
    }

    @Test
    void anInvalidEmailIsRejected() {
        assertThatThrownBy(() -> useCase.execute(new RegisterAccountCommand("nope", "s3cret-pass")))
                .isInstanceOf(InvalidEmailException.class);

        verify(accounts, never()).save(any());
    }

    @Test
    void aFailingSaveNeverQueuesTheEvent() {
        when(hasher.hash("s3cret-pass")).thenReturn(HASH);
        when(accounts.save(any(Account.class))).thenThrow(new EmailAlreadyExistsException());

        assertThatThrownBy(() -> useCase.execute(new RegisterAccountCommand("race@user.io", "s3cret-pass")))
                .isInstanceOf(EmailAlreadyExistsException.class);

        verify(outbox, never()).enqueue(any(UserRegisteredEvent.class));
    }

    @Test
    void theCommandNeverPrintsThePassword() {
        assertThat(new RegisterAccountCommand("a@b.io", "s3cret-pass").toString()).doesNotContain("s3cret");
    }
}
