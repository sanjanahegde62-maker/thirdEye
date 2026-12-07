package com.thirdeye.backend;

import com.thirdeye.backend.security.CsrfCookieFilter;
import com.thirdeye.backend.security.SpaCsrfTokenRequestHandler;
import com.thirdeye.backend.service.AppUserService;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.www.BasicAuthenticationFilter;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.io.IOException;
import java.util.List;

/**
 * Hardened Spring Security configuration for ThirdEye AI.
 *
 * <ul>
 *   <li>Session-based authentication with explicit session creation policy</li>
 *   <li>Double-submit cookie CSRF protection with {@link SpaCsrfTokenRequestHandler} for SPA support</li>
 *   <li>H2 console disabled by default and restricted conditionally to development</li>
 *   <li>Strict HTTP security headers: CSP, HSTS, frame options, referrer policy, permissions policy</li>
 *   <li>Centralised, authoritative CORS configuration registered on all routes</li>
 *   <li>Strict endpoint authorization: public auth endpoints and CSRF retrieval only; all other routes authenticated</li>
 *   <li>JSON 401/403 responses without redirects or information leakage</li>
 * </ul>
 */
@Configuration
@EnableWebSecurity
public class SecurityConfig {

    private final AppUserService appUserService;
    private final PasswordEncoder passwordEncoder;

    @Value("${thirdeye.cors.allowed-origins:http://localhost:5173,http://localhost:5174,https://third-eye-mocha.vercel.app,https://*.vercel.app}")
    private List<String> allowedOrigins;

    @Value("${spring.h2.console.enabled:false}")
    private boolean h2ConsoleEnabled;

    @Value("${server.servlet.session.cookie.same-site:lax}")
    private String cookieSameSite;

    @Value("${server.servlet.session.cookie.secure:false}")
    private boolean cookieSecure;

    public SecurityConfig(AppUserService appUserService, PasswordEncoder passwordEncoder) {
        this.appUserService  = appUserService;
        this.passwordEncoder = passwordEncoder;
    }

    @Bean
    public DaoAuthenticationProvider authenticationProvider() {
        DaoAuthenticationProvider provider = new DaoAuthenticationProvider(appUserService);
        provider.setPasswordEncoder(passwordEncoder);
        return provider;
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOriginPatterns(allowedOrigins);
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of(
                "Content-Type", "Authorization", "Accept", "Origin", "X-Requested-With",
                "X-XSRF-TOKEN", "X-CSRF-TOKEN"
        ));
        configuration.setExposedHeaders(List.of("X-XSRF-TOKEN", "Retry-After"));
        configuration.setAllowCredentials(true);
        configuration.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        CookieCsrfTokenRepository csrfTokenRepository = CookieCsrfTokenRepository.withHttpOnlyFalse();
        csrfTokenRepository.setCookiePath("/");
        csrfTokenRepository.setHeaderName("X-XSRF-TOKEN");
        csrfTokenRepository.setCookieCustomizer(cookie -> {
            cookie.sameSite(cookieSameSite);
            cookie.secure(cookieSecure);
        });

        http
            // ── CORS & CSRF ──────────────────────────────────────────────────
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .csrf(csrf -> {
                csrf.csrfTokenRepository(csrfTokenRepository)
                    .csrfTokenRequestHandler(new SpaCsrfTokenRequestHandler())
                    .ignoringRequestMatchers(
                        "/api/auth/register",
                        "/api/auth/login",
                        "/api/auth/logout"
                    );
                if (h2ConsoleEnabled) {
                    csrf.ignoringRequestMatchers("/h2-console/**");
                }
            })
            .addFilterAfter(new CsrfCookieFilter(), BasicAuthenticationFilter.class)

            // ── Security Headers ─────────────────────────────────────────────
            .headers(headers -> {
                if (h2ConsoleEnabled) {
                    headers.frameOptions(f -> f.sameOrigin());
                } else {
                    headers.frameOptions(f -> f.deny());
                }
                headers.contentTypeOptions(c -> {});
                headers.httpStrictTransportSecurity(hsts -> hsts.includeSubDomains(true).maxAgeInSeconds(31536000));
                headers.referrerPolicy(r -> r.policy(ReferrerPolicyHeaderWriter.ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN));
                headers.permissionsPolicy(p -> p.policy("camera=(), microphone=(), geolocation=()"));
                headers.contentSecurityPolicy(csp -> csp.policyDirectives(
                    "default-src 'self'; frame-ancestors 'self'; script-src 'self'; " +
                    "style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; " +
                    "font-src 'self' data:; connect-src 'self' https: http:;"
                ));
            })

            // ── Session Management ───────────────────────────────────────────
            .sessionManagement(sm ->
                sm.sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED))

            // ── Authorization Rules ──────────────────────────────────────────
            .authorizeHttpRequests(auth -> {
                // Public health, auth, and CSRF endpoints
                auth.requestMatchers(HttpMethod.GET,  "/api/health").permitAll()
                    .requestMatchers(HttpMethod.POST, "/api/auth/register").permitAll()
                    .requestMatchers(HttpMethod.POST, "/api/auth/login").permitAll()
                    .requestMatchers(HttpMethod.POST, "/api/auth/logout").permitAll()
                    .requestMatchers(HttpMethod.GET,  "/api/auth/me").permitAll()
                    .requestMatchers(HttpMethod.GET,  "/api/auth/csrf").permitAll();

                // H2 console — strictly conditional on development property
                if (h2ConsoleEnabled) {
                    auth.requestMatchers("/h2-console/**").permitAll();
                }

                // All other API and application requests require authentication
                auth.requestMatchers("/api/**").authenticated()
                    .anyRequest().authenticated();
            })

            // ── Disable form login and HTTP basic ────────────────────────────
            .formLogin(fl -> fl.disable())
            .httpBasic(hb -> hb.disable())

            // ── Custom JSON 401 / 403 response handlers ──────────────────────
            .exceptionHandling(ex -> ex
                .authenticationEntryPoint((request, response, e) ->
                    writeJson(response, HttpServletResponse.SC_UNAUTHORIZED,
                        "{\"error\":\"Unauthorized\",\"message\":\"Authentication required\"}"))
                .accessDeniedHandler((request, response, e) ->
                    writeJson(response, HttpServletResponse.SC_FORBIDDEN,
                        "{\"error\":\"Forbidden\",\"message\":\"Access denied\"}"))
            )

            // ── Wire in UserDetailsService ───────────────────────────────────
            .authenticationProvider(authenticationProvider());

        return http.build();
    }

    private static void writeJson(HttpServletResponse response, int status, String body)
            throws IOException {
        response.setStatus(status);
        response.setContentType("application/json");
        response.getWriter().write(body);
    }
}
