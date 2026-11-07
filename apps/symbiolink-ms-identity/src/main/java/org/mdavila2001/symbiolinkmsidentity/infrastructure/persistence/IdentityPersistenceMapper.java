package org.mdavila2001.symbiolinkmsidentity.infrastructure.persistence;

import java.util.Optional;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Account;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountStatus;
import org.mdavila2001.symbiolinkmsidentity.domain.model.ClientContext;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Email;
import org.mdavila2001.symbiolinkmsidentity.domain.model.LoginAttempts;
import org.mdavila2001.symbiolinkmsidentity.domain.model.PasswordHash;
import org.mdavila2001.symbiolinkmsidentity.domain.model.RefreshSession;
import org.mdavila2001.symbiolinkmsidentity.domain.model.RefreshTokenHash;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Role;
import org.mdavila2001.symbiolinkmsidentity.domain.model.SessionId;
import org.mdavila2001.symbiolinkmsidentity.domain.model.SessionLifetime;
import org.springframework.stereotype.Component;

/** The only place where nullable columns meet the Optional-based domain. */
@Component
public class IdentityPersistenceMapper {

    public Account toDomain(AccountJpaEntity entity) {
        return new Account(
                new AccountId(entity.getId()),
                new Email(entity.getEmail()),
                new PasswordHash(entity.getPasswordHash()),
                Role.valueOf(entity.getRole()),
                AccountStatus.valueOf(entity.getStatus()),
                new LoginAttempts(entity.getFailedLoginAttempts(), Optional.ofNullable(entity.getLockedUntil())),
                entity.getCreatedAt());
    }

    public AccountJpaEntity toNewEntity(Account account) {
        var entity = new AccountJpaEntity(
                account.id().value(), account.email().value(), account.passwordHash().value(), account.createdAt());
        applyTo(entity, account);
        return entity;
    }

    public void applyTo(AccountJpaEntity entity, Account account) {
        entity.applyStanding(account.role().name(), account.status().name());
        entity.applyAttempts(account.attempts().failed(), account.attempts().lockedUntil().orElse(null));
    }

    public RefreshSession toDomain(RefreshSessionJpaEntity entity) {
        return new RefreshSession(
                new SessionId(entity.getId()),
                new AccountId(entity.getAccountId()),
                new RefreshTokenHash(entity.getTokenHash()),
                new ClientContext(
                        Optional.ofNullable(entity.getIpAddress()),
                        Optional.ofNullable(entity.getDeviceFingerprint())),
                new SessionLifetime(
                        entity.getCreatedAt(), entity.getExpiresAt(), Optional.ofNullable(entity.getRevokedAt())));
    }

    public RefreshSessionJpaEntity toNewEntity(RefreshSession session) {
        var entity = new RefreshSessionJpaEntity(
                session.id().value(), session.accountId().value(), session.tokenHash().value(),
                session.lifetime().issuedAt());
        applyTo(entity, session);
        return entity;
    }

    public void applyTo(RefreshSessionJpaEntity entity, RefreshSession session) {
        entity.applyOrigin(
                session.client().ipAddress().orElse(null), session.client().deviceFingerprint().orElse(null));
        entity.applyLifetime(session.lifetime().expiresAt(), session.lifetime().revokedAt().orElse(null));
    }
}
