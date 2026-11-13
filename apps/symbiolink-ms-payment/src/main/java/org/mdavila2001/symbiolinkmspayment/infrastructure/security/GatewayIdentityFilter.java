package org.mdavila2001.symbiolinkmspayment.infrastructure.security;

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

public final class GatewayIdentityFilter extends OncePerRequestFilter {

    public static final String ACCOUNT_ID_HEADER = "X-Account-Id";
    public static final String USER_ROLE_HEADER = "X-User-Role";

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {
        extractIdentity(request).ifPresent(this::authenticateContext);
        filterChain.doFilter(request, response);
    }

    private Optional<AuthenticatedAccount> extractIdentity(HttpServletRequest request) {
        String rawAccountId = request.getHeader(ACCOUNT_ID_HEADER);
        String rawRole = request.getHeader(USER_ROLE_HEADER);
        return parseUuid(rawAccountId).map(uuid -> new AuthenticatedAccount(uuid, rawRole));
    }

    private Optional<UUID> parseUuid(String rawAccountId) {
        if (rawAccountId == null || rawAccountId.isBlank()) {
            return Optional.empty();
        }
        try {
            return Optional.of(UUID.fromString(rawAccountId.trim()));
        } catch (IllegalArgumentException ex) {
            return Optional.empty();
        }
    }

    private void authenticateContext(AuthenticatedAccount principal) {
        List<SimpleGrantedAuthority> authorities =
                List.of(new SimpleGrantedAuthority(principal.role()));
        UsernamePasswordAuthenticationToken authentication =
                new UsernamePasswordAuthenticationToken(principal, null, authorities);
        SecurityContextHolder.getContext().setAuthentication(authentication);
    }
}

