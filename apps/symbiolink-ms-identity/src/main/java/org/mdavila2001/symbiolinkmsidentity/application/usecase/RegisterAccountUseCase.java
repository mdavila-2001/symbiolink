package org.mdavila2001.symbiolinkmsidentity.application.usecase;

import java.time.Clock;
import java.time.Instant;
import org.mdavila2001.symbiolinkmsidentity.application.dto.AccountRegisteredResult;
import org.mdavila2001.symbiolinkmsidentity.application.dto.RegisterAccountCommand;
import org.mdavila2001.symbiolinkmsidentity.domain.event.UserRegisteredEvent;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.EmailAlreadyExistsException;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Account;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Email;
import org.mdavila2001.symbiolinkmsidentity.domain.model.PasswordPolicy;
import org.mdavila2001.symbiolinkmsidentity.domain.port.AccountRepository;
import org.mdavila2001.symbiolinkmsidentity.domain.port.OutboxRepository;
import org.mdavila2001.symbiolinkmsidentity.domain.port.PasswordHasher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Creates the account and queues identity.user.registered in one transaction: both happen or neither does. */
@Service
public class RegisterAccountUseCase {

    private final AccountRepository accounts;
    private final PasswordHasher hasher;
    private final OutboxRepository outbox;
    private final Clock clock;

    public RegisterAccountUseCase(
            AccountRepository accounts, PasswordHasher hasher, OutboxRepository outbox, Clock clock) {
        this.accounts = accounts;
        this.hasher = hasher;
        this.outbox = outbox;
        this.clock = clock;
    }

    @Transactional
    public AccountRegisteredResult execute(RegisterAccountCommand command) {
        Email email = Email.of(command.email());
        PasswordPolicy.ensureAcceptable(command.password());
        if (accounts.existsByEmail(email)) {
            throw new EmailAlreadyExistsException();
        }
        Instant now = clock.instant();
        Account saved = accounts.save(Account.registerNew(email, hasher.hash(command.password()), now));
        outbox.enqueue(UserRegisteredEvent.about(saved, now));
        return AccountRegisteredResult.from(saved);
    }
}
