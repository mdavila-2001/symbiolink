package org.mdavila2001.symbiolinkmspayment.infrastructure.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    private static final String HEALTH_ENDPOINT = "/actuator/**";
    private static final String WEBHOOK_ENDPOINT = "/api/v1/payments/webhooks/**";
    private static final String UNAUTHENTICATED_PROBLEM_TEMPLATE = """
            {"type":"https://errors.symbiolink.io/v1/unauthenticated",\
            "title":"Unauthenticated",\
            "status":401,\
            "detail":"Missing or invalid X-Account-Id gateway header.",\
            "instance":"%s",\
            "code":"ERR_UNAUTHENTICATED_401"}""";

    // S4502 (CSRF disabled) is a justified exception to rule 06 s2.1: this is a stateless resource server
    // (SessionCreationPolicy.STATELESS, form login and HTTP Basic disabled, no authentication cookies), so there is
    // no ambient browser credential for a cross-site request to ride on. Authentication is the bearer JWT / the
    // identity the API gateway injects. Sonar triage is not versioned, hence the in-code, rule-cited suppression.
    @SuppressWarnings("java:S4502")
    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        return http
                .csrf(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HEALTH_ENDPOINT, WEBHOOK_ENDPOINT).permitAll()
                        .anyRequest().authenticated())
                .exceptionHandling(ex -> ex.authenticationEntryPoint(problemEntryPoint()))
                .addFilterBefore(new GatewayIdentityFilter(), UsernamePasswordAuthenticationFilter.class)
                .build();
    }

    private AuthenticationEntryPoint problemEntryPoint() {
        return (request, response, authException) -> writeUnauthorizedProblem(request, response);
    }

    private void writeUnauthorizedProblem(HttpServletRequest request, HttpServletResponse response) throws IOException {
        response.setStatus(HttpStatus.UNAUTHORIZED.value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        String body = UNAUTHENTICATED_PROBLEM_TEMPLATE.formatted(request.getRequestURI());
        response.getWriter().write(body);
    }
}

