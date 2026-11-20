package org.mdavila2001.symbiolinkmsidentity.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsidentity.application.dto.AccountSummary;
import org.mdavila2001.symbiolinkmsidentity.application.dto.AccountSummaryPage;
import org.mdavila2001.symbiolinkmsidentity.application.dto.ListAccountsQuery;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidAccountFilterException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidPaginationException;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Account;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountPage;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountSearchFilter;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountStatus;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Email;
import org.mdavila2001.symbiolinkmsidentity.domain.model.LoginAttempts;
import org.mdavila2001.symbiolinkmsidentity.domain.model.PasswordHash;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Role;
import org.mdavila2001.symbiolinkmsidentity.domain.port.AccountRepository;

class ListAccountsUseCaseTest {

    private static final Instant NOW = Instant.parse("2026-11-16T12:00:00Z");

    private final AccountRepository accounts = mock(AccountRepository.class);
    private final ListAccountsUseCase useCase = new ListAccountsUseCase(accounts);

    private static Account account(String email, Role role, AccountStatus status, Instant createdAt) {
        return new Account(
                AccountId.newId(),
                Email.of(email),
                new PasswordHash("$argon2id$secret"),
                role,
                status,
                LoginAttempts.none(),
                createdAt);
    }

    @Test
    void returnsPaginatedSummariesWithMaskedEmails() {
        Account first = account("valeria@symbiolink.io", Role.ROLE_USER, AccountStatus.ACTIVE, NOW);
        Account second = account("ab@domain.com", Role.ROLE_ADMIN, AccountStatus.SUSPENDED, NOW.minusSeconds(60));
        when(accounts.findPage(0, 20, AccountSearchFilter.none()))
                .thenReturn(new AccountPage(List.of(first, second), 0, 20, 2, 1));

        AccountSummaryPage result = useCase.execute(new ListAccountsQuery(0, 20));

        assertThat(result.page()).isZero();
        assertThat(result.size()).isEqualTo(20);
        assertThat(result.totalElements()).isEqualTo(2);
        assertThat(result.totalPages()).isEqualTo(1);
        assertThat(result.items()).containsExactly(
                new AccountSummary(first.id(), "v***a@symbiolink.io", Role.ROLE_USER, AccountStatus.ACTIVE, NOW),
                new AccountSummary(second.id(), "a***@domain.com", Role.ROLE_ADMIN, AccountStatus.SUSPENDED, NOW.minusSeconds(60)));
        verify(accounts).findPage(0, 20, AccountSearchFilter.none());
    }

    @Test
    void passesSearchAndStatusFiltersToRepository() {
        AccountSearchFilter filter = new AccountSearchFilter(Optional.of("demo"), Optional.of(AccountStatus.SUSPENDED));
        when(accounts.findPage(0, 20, filter)).thenReturn(new AccountPage(List.of(), 0, 20, 0, 0));

        AccountSummaryPage result = useCase.execute(
                new ListAccountsQuery(0, 20, Optional.of("  demo  "), Optional.of(AccountStatus.SUSPENDED)));

        assertThat(result.items()).isEmpty();
        verify(accounts).findPage(0, 20, filter);
    }

    @Test
    void returnsEmptyPageWhenNoAccountsExist() {
        when(accounts.findPage(0, 10, AccountSearchFilter.none()))
                .thenReturn(new AccountPage(List.of(), 0, 10, 0, 0));

        AccountSummaryPage result = useCase.execute(new ListAccountsQuery(0, 10));

        assertThat(result.items()).isEmpty();
        assertThat(result.totalElements()).isZero();
        assertThat(result.totalPages()).isZero();
    }

    @Test
    void rejectsInvalidPaginationParametersAndFilters() {
        assertThatThrownBy(() -> new ListAccountsQuery(-1, 20)).isInstanceOf(InvalidPaginationException.class);
        assertThatThrownBy(() -> new ListAccountsQuery(0, 0)).isInstanceOf(InvalidPaginationException.class);
        assertThatThrownBy(() -> new ListAccountsQuery(0, 101)).isInstanceOf(InvalidPaginationException.class);
        assertThatThrownBy(() -> ListAccountsQuery.parseStatusFilter("BANNED"))
                .isInstanceOf(InvalidAccountFilterException.class);
    }
}
