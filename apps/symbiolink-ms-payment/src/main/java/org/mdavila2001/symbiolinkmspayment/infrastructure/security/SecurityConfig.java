package org.mdavila2001.symbiolinkmspayment.infrastructure.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;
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
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import tools.jackson.databind.json.JsonMapper;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    private static final String HEALTH_ENDPOINT = "/actuator/**";
    private static final String WEBHOOK_ENDPOINT = "/api/v1/payments/webhooks/**";
    private static final String ADMIN_PAYMENTS_ENDPOINT = "/api/v1/admin/payments/**";
    private static final String ADMIN_ROLE = "ROLE_ADMIN";
    private static final String PROBLEM_TYPE = "https://errors.symbiolink.io/v1/unauthenticated";
    private static final String PROBLEM_TITLE = "Unauthenticated";
    private static final String PROBLEM_DETAIL = "Missing or invalid X-Account-Id gateway header.";
    private static final String PROBLEM_CODE = "ERR_UNAUTHENTICATED_401";
    private static final String FORBIDDEN_TYPE = "https://errors.symbiolink.io/v1/forbidden";
    private static final String FORBIDDEN_TITLE = "Forbidden";
    private static final String FORBIDDEN_DETAIL = "Admin role required.";
    private static final String FORBIDDEN_CODE = "ERR_FORBIDDEN_403";
    private static final JsonMapper JSON_MAPPER = JsonMapper.builder().build();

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
                        .requestMatchers(ADMIN_PAYMENTS_ENDPOINT).hasAuthority(ADMIN_ROLE)
                        .anyRequest().authenticated())
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint(problemEntryPoint())
                        .accessDeniedHandler(forbiddenHandler()))
                .addFilterBefore(new GatewayIdentityFilter(), UsernamePasswordAuthenticationFilter.class)
                .build();
    }

    private AuthenticationEntryPoint problemEntryPoint() {
        return (request, response, authException) -> writeProblem(
                response, HttpStatus.UNAUTHORIZED, serializeUnauthorizedProblem(request.getRequestURI()));
    }

    private AccessDeniedHandler forbiddenHandler() {
        return (request, response, ex) -> writeProblem(
                response, HttpStatus.FORBIDDEN, serializeForbiddenProblem(request.getRequestURI()));
    }

    static String serializeUnauthorizedProblem(String requestUri) {
        return serializeProblem(
                PROBLEM_TYPE, PROBLEM_TITLE, HttpStatus.UNAUTHORIZED.value(), PROBLEM_DETAIL, requestUri, PROBLEM_CODE);
    }

    static String serializeForbiddenProblem(String requestUri) {
        return serializeProblem(
                FORBIDDEN_TYPE, FORBIDDEN_TITLE, HttpStatus.FORBIDDEN.value(), FORBIDDEN_DETAIL, requestUri, FORBIDDEN_CODE);
    }

    private static String serializeProblem(
            String type, String title, int status, String detail, String requestUri, String code) {
        Map<String, Object> problem = new LinkedHashMap<>();
        problem.put("type", type);
        problem.put("title", title);
        problem.put("status", status);
        problem.put("detail", detail);
        problem.put("instance", requestUri);
        problem.put("code", code);
        return JSON_MAPPER.writeValueAsString(problem);
    }

    private void writeProblem(HttpServletResponse response, HttpStatus status, String body) throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter().write(body);
    }
}
