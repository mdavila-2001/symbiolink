package org.mdavila2001.symbiolinkmsprofile.infrastructure.config;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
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

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    private static final String HEALTH_ENDPOINT = "/actuator/health";
    private static final String HEALTH_SUBPATHS = "/actuator/health/**";
    private static final String PUBLIC_PROFILES = "/api/v1/public/**";
    private static final String LINK_SOURCES_ENDPOINT = "/api/v1/link-sources";
    private static final String ADMIN_ENDPOINTS = "/api/v1/admin/**";
    private static final String ROLE_ADMIN = "ROLE_ADMIN";
    private static final String GO_SHORT = "/go/**";
    private static final String GO_API = "/api/v1/go/**";
    private static final String UNAUTHENTICATED_PROBLEM_TEMPLATE = """
            {"type":"https://errors.symbiolink.io/v1/unauthenticated",\
            "title":"Unauthenticated",\
            "status":401,\
            "detail":"Missing or invalid X-Account-Id gateway header.",\
            "instance":"%s",\
            "code":"ERR_UNAUTHENTICATED_401"}""";
    private static final String FORBIDDEN_PROBLEM_TEMPLATE = """
            {"type":"https://errors.symbiolink.io/v1/forbidden",\
            "title":"Forbidden",\
            "status":403,\
            "detail":"Administrative privileges are required for this endpoint.",\
            "instance":"%s",\
            "code":"ERR_FORBIDDEN_403"}""";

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
                        .requestMatchers(HEALTH_ENDPOINT, HEALTH_SUBPATHS).permitAll()
                        .requestMatchers(PUBLIC_PROFILES, GO_SHORT, GO_API).permitAll()
                        .requestMatchers(HttpMethod.GET, LINK_SOURCES_ENDPOINT).permitAll()
                        .requestMatchers(ADMIN_ENDPOINTS).hasAuthority(ROLE_ADMIN)
                        .anyRequest().authenticated())
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint(problemEntryPoint())
                        .accessDeniedHandler(problemAccessDeniedHandler()))
                .addFilterBefore(new GatewayIdentityFilter(), UsernamePasswordAuthenticationFilter.class)
                .build();
    }

    private AuthenticationEntryPoint problemEntryPoint() {
        return (request, response, authException) -> writeProblem(
                response, HttpStatus.UNAUTHORIZED, UNAUTHENTICATED_PROBLEM_TEMPLATE, request);
    }

    private AccessDeniedHandler problemAccessDeniedHandler() {
        return (request, response, accessDeniedException) -> writeProblem(
                response, HttpStatus.FORBIDDEN, FORBIDDEN_PROBLEM_TEMPLATE, request);
    }

    private void writeProblem(
            HttpServletResponse response,
            HttpStatus status,
            String template,
            HttpServletRequest request) throws IOException {
        response.setStatus(status.value());
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        String instance = sanitizeJson(request.getRequestURI());
        response.getWriter().write(template.formatted(instance));
    }

    private String sanitizeJson(String value) {
        if (value == null) {
            return "";
        }
        return value.replace("\\", "\\\\").replace("\"", "\\\"");
    }
}
