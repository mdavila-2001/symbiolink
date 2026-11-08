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
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import tools.jackson.databind.json.JsonMapper;

@Configuration
public class SecurityConfig {

    private static final String[] PUBLIC_POSTS = {
        "/api/v1/auth/register", "/api/v1/auth/login", "/api/v1/auth/refresh"
    };
    private static final String[] PUBLIC_GETS = {"/health", "/actuator/health", "/actuator/health/**"};
    private static final String UNAUTHENTICATED_DETAIL = "Missing or invalid X-Account-Id gateway header.";

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, AuthenticationEntryPoint entryPoint)
            throws Exception {
        http.csrf(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(a -> a
                        .requestMatchers(HttpMethod.POST, PUBLIC_POSTS).permitAll()
                        .requestMatchers(HttpMethod.GET, PUBLIC_GETS).permitAll()
                        .anyRequest().authenticated())
                .exceptionHandling(e -> e.authenticationEntryPoint(entryPoint))
                .addFilterBefore(new GatewayIdentityFilter(), UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    @Bean
    public AuthenticationEntryPoint problemEntryPoint(JsonMapper mapper, Clock clock) {
        return (request, response, ex) -> writeUnauthenticated(mapper, clock, request, response);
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
}
