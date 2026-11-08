package org.mdavila2001.symbiolinkmsidentity.application.usecase;

import java.time.Clock;
import java.time.Instant;
import org.mdavila2001.symbiolinkmsidentity.application.dto.AuthTokensResult;
import org.mdavila2001.symbiolinkmsidentity.application.dto.LoginCommand;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidCredentialsException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidEmailException;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Account;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Email;
import org.mdavila2001.symbiolinkmsidentity.domain.model.LoginAttempts;
import org.mdavila2001.symbiolinkmsidentity.domain.model.PasswordHash;
import org.mdavila2001.symbiolinkmsidentity.domain.port.AccountRepository;
import org.mdavila2001.symbiolinkmsidentity.domain.port.PasswordHasher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Order matters: lock window, then password, then account status. A locked account is never a password oracle
 * and a suspended account is only revealed to whoever knows its password. Failed attempts must be committed,
 * hence noRollbackFor.
 */
@Service
public class LoginUseCase {

    private static final String DECOY_PASSWORD = "decoy-password-for-constant-time";

    private final AccountRepository accounts;
    private final PasswordHasher hasher;
    private final SessionTokenIssuer tokens;
    private final Clock clock;
    private final PasswordHash decoy;

    public LoginUseCase(
            AccountRepository accounts, PasswordHasher hasher, SessionTokenIssuer tokens, Clock clock) {
        this.accounts = accounts;
        this.hasher = hasher;
        this.tokens = tokens;
        this.clock = clock;
        this.decoy = hasher.hash(DECOY_PASSWORD);
    }

    @Transactional(noRollbackFor = InvalidCredentialsException.class)
    public AuthTokensResult execute(LoginCommand command) {
        Instant now = clock.instant();
        Account account = accounts.findByEmailForUpdate(emailOf(command))
                .orElseThrow(() -> rejectUnknownAccount(command.password()));
        account.ensureNotLocked(now);
        if (!hasher.matches(command.password(), account.passwordHash())) {
            accounts.save(account.registerFailedAttempt(now));
            throw new InvalidCredentialsException();
        }
        account.ensureStatusAllowsAuthentication();
        recordSuccess(account);
        return tokens.issueFor(account, command.client(), now);
    }

    private static Email emailOf(LoginCommand command) {
        try {
            return Email.of(command.email());
        } catch (InvalidEmailException malformed) {
            throw new InvalidCredentialsException();
        }
    }

    /** Spends the same hashing time as a real check so response latency does not reveal unknown e-mails. */
    private InvalidCredentialsException rejectUnknownAccount(String password) {
        hasher.matches(password, decoy);
        return new InvalidCredentialsException();
    }

    private void recordSuccess(Account account) {
        if (!account.attempts().equals(LoginAttempts.none())) {
            accounts.save(account.registerSuccessfulLogin());
        }
    }
}
