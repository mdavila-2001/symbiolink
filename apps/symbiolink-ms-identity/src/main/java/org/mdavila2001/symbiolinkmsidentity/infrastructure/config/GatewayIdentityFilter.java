package org.mdavila2001.symbiolinkmsidentity.infrastructure.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Trusts the identity headers injected by the api-gateway (it strips any client-supplied copy).
 * A missing or malformed X-Account-Id leaves the request unauthenticated.
 */
public final class GatewayIdentityFilter extends OncePerRequestFilter {

    public static final String ACCOUNT_ID_HEADER = "X-Account-Id";
    public static final String ROLE_HEADER = "X-User-Role";

    @Override
    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        parseAccountId(request.getHeader(ACCOUNT_ID_HEADER))
                .map(accountId -> new AuthenticatedAccount(accountId, request.getHeader(ROLE_HEADER)))
                .ifPresent(GatewayIdentityFilter::authenticate);
        chain.doFilter(request, response);
    }

    private static void authenticate(AuthenticatedAccount account) {
        var authority = new SimpleGrantedAuthority(account.role());
        var token = new UsernamePasswordAuthenticationToken(account, null, List.of(authority));
        SecurityContextHolder.getContext().setAuthentication(token);
    }

    private static Optional<UUID> parseAccountId(String raw) {
        if (raw == null || raw.isBlank()) {
            return Optional.empty();
        }
        try {
            return Optional.of(UUID.fromString(raw.trim()));
        } catch (IllegalArgumentException malformed) {
            return Optional.empty();
        }
    }
}
