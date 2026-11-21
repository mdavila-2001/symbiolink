package org.mdavila2001.symbiolinkmsidentity.infrastructure.adapter;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.EmailAlreadyExistsException;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Account;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountPage;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountSearchFilter;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountStatus;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Email;
import org.mdavila2001.symbiolinkmsidentity.domain.model.PasswordHash;
import org.mdavila2001.symbiolinkmsidentity.support.IntegrationTestBase;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.support.TransactionTemplate;

class JpaAccountRepositoryAdapterTest extends IntegrationTestBase {

    private static final Instant NOW = Instant.parse("2026-11-07T12:00:00Z");

    @Autowired
    private JpaAccountRepositoryAdapter accounts;

    @Autowired
    private TransactionTemplate transaction;

    private static Account newAccount(String email) {
        return Account.registerNew(Email.of(email), new PasswordHash("$argon2id$hash"), NOW);
    }

    @Test
    void savesAndReadsBackEveryColumn() {
        Account saved = accounts.save(newAccount("a@b.io"));

        Account found = transaction.execute(s -> accounts.findByEmailForUpdate(Email.of("a@b.io")).orElseThrow());
        assertThat(found).isEqualTo(saved);
        assertThat(found.status()).isEqualTo(AccountStatus.ACTIVE);
        assertThat(found.createdAt().truncatedTo(ChronoUnit.MILLIS)).isEqualTo(NOW);
        assertThat(accounts.existsByEmail(Email.of("a@b.io"))).isTrue();
        assertThat(accounts.existsByEmail(Email.of("other@b.io"))).isFalse();
    }

    @Test
    void persistsFailedAttemptsAndTheLockWindow() {
        Account locked = accounts.save(newAccount("lock@b.io"));
        for (int i = 0; i < 5; i++) {
            locked = locked.registerFailedAttempt(NOW);
        }
        accounts.save(locked);

        Account reloaded = transaction.execute(s -> accounts.findByEmailForUpdate(Email.of("lock@b.io")).orElseThrow());
        assertThat(reloaded.attempts().failed()).isZero();
        assertThat(reloaded.attempts().lockedUntil()).contains(NOW.plusSeconds(15 * 60));
    }

    @Test
    void searchesByEmailFragmentAccountIdFragmentAndStatus() {
        Account ada = accounts.save(newAccount("ada.search@b.io"));
        accounts.save(newAccount("grace.search@b.io"));
        String idFragment = ada.id().value().toString().substring(0, 8).toUpperCase(java.util.Locale.ROOT);

        AccountPage byEmail = accounts.findPage(0, 10, filter("ADA.SEARCH", Optional.empty()));
        AccountPage byId = accounts.findPage(0, 10, filter(idFragment, Optional.empty()));
        AccountPage byIdAndStatus = accounts.findPage(0, 10, filter(idFragment, Optional.of(AccountStatus.ACTIVE)));
        AccountPage suspendedOnly = accounts.findPage(0, 10, filter("search", Optional.of(AccountStatus.SUSPENDED)));

        assertThat(byEmail.items()).extracting(Account::id).containsExactly(ada.id());
        assertThat(byId.items()).extracting(Account::id).contains(ada.id());
        assertThat(byIdAndStatus.items()).extracting(Account::id).contains(ada.id());
        assertThat(suspendedOnly.items()).isEmpty();
    }

    private static AccountSearchFilter filter(String term, Optional<AccountStatus> status) {
        return new AccountSearchFilter(Optional.of(term), status);
    }

    @Test
    void translatesTheUniqueEmailViolationIntoADomainError() {
        accounts.save(newAccount("dup@b.io"));

        assertThatThrownBy(() -> accounts.save(newAccount("dup@b.io"))).isInstanceOf(EmailAlreadyExistsException.class);
    }

    @Test
    void anUnknownEmailYieldsAnEmptyOptional() {
        Optional<Account> found = transaction.execute(s -> accounts.findByEmailForUpdate(Email.of("ghost@b.io")));

        assertThat(found).isEmpty();
    }
}
