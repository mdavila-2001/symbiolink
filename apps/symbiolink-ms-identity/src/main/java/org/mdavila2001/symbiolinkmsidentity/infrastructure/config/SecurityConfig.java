package org.mdavila2001.symbiolinkmsidentity.infrastructure.config;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Clock;
import org.mdavila2001.symbiolinkmsidentity.presentation.handler.ProblemCode;
import org.mdavila2001.symbiolinkmsidentity.presentation.handler.ProblemResponses;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import tools.jackson.databind.json.JsonMapper;

@Configuration
public class SecurityConfig {

    private static final String[] PUBLIC_POSTS = {
        "/api/v1/auth/register", "/api/v1/auth/login", "/api/v1/auth/refresh"
    };
    private static final String[] PUBLIC_GETS = {"/health", "/actuator/health", "/actuator/health/**"};
    private static final String UNAUTHENTICATED_DETAIL = "Missing or invalid X-Account-Id gateway header.";
    private static final String FORBIDDEN_DETAIL = "This operation requires the ROLE_ADMIN role.";
    private static final String ADMIN_PATHS = "/api/v1/admin/**";
    private static final String ADMIN_AUTHORITY = "ROLE_ADMIN";

    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http, AuthenticationEntryPoint entryPoint, AccessDeniedHandler deniedHandler)
            throws Exception {
        http.csrf(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(a -> a
                        .requestMatchers(HttpMethod.POST, PUBLIC_POSTS).permitAll()
                        .requestMatchers(HttpMethod.GET, PUBLIC_GETS).permitAll()
                        .requestMatchers(ADMIN_PATHS).hasAuthority(ADMIN_AUTHORITY)
                        .anyRequest().authenticated())
                .exceptionHandling(e -> e.authenticationEntryPoint(entryPoint).accessDeniedHandler(deniedHandler))
                .addFilterBefore(new GatewayIdentityFilter(), UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    @Bean
    public AuthenticationEntryPoint problemEntryPoint(JsonMapper mapper, Clock clock) {
        return (request, response, ex) -> writeUnauthenticated(mapper, clock, request, response);
    }

    @Bean
    public AccessDeniedHandler problemAccessDeniedHandler(JsonMapper mapper, Clock clock) {
        return (request, response, ex) -> writeProblem(mapper, clock, request, response);
    }

    /** An empty user store keeps Spring Boot from generating (and logging) a default password. */
    @Bean
    public InMemoryUserDetailsManager emptyUserDetailsService() {
        return new InMemoryUserDetailsManager();
    }

    private static void writeUnauthenticated(
            JsonMapper mapper, Clock clock, HttpServletRequest request, HttpServletResponse response)
            throws IOException {
        var problem = ProblemResponses.problem(
                ProblemCode.UNAUTHENTICATED, UNAUTHENTICATED_DETAIL, request.getRequestURI(), clock);
        response.setStatus(ProblemCode.UNAUTHENTICATED.status().value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        mapper.writeValue(response.getOutputStream(), problem);
    }

    private static void writeProblem(
            JsonMapper mapper, Clock clock, HttpServletRequest request, HttpServletResponse response)
            throws IOException {
        var problem = ProblemResponses.problem(ProblemCode.FORBIDDEN, FORBIDDEN_DETAIL, request.getRequestURI(), clock);
        response.setStatus(ProblemCode.FORBIDDEN.status().value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        mapper.writeValue(response.getOutputStream(), problem);
    }
}
