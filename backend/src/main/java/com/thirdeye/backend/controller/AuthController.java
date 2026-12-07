package com.thirdeye.backend.controller;

import com.thirdeye.backend.entity.AppUser;
import com.thirdeye.backend.security.RateLimitingService;
import com.thirdeye.backend.service.AppUserService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.regex.Pattern;

/**
 * REST endpoints for registration, login, logout, current-user lookup, and CSRF token retrieval.
 *
 * POST /api/auth/register  — create account
 * POST /api/auth/login     — authenticate, create session
 * POST /api/auth/logout    — invalidate session
 * GET  /api/auth/me        — return current user (requires active session)
 * GET  /api/auth/csrf      — return CSRF token for SPA clients
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private static final Pattern EMAIL_RE =
            Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");

    private final AppUserService       userService;
    private final AuthenticationManager authManager;
    private final RateLimitingService   rateLimitingService;

    public AuthController(AppUserService userService,
                          AuthenticationManager authManager,
                          RateLimitingService rateLimitingService) {
        this.userService         = userService;
        this.authManager         = authManager;
        this.rateLimitingService = rateLimitingService;
    }

    // ── POST /api/auth/register ───────────────────────────────────────────────

    @PostMapping("/register")
    public ResponseEntity<Object> register(@RequestBody Map<String, String> body,
                                           HttpServletRequest request) {
        String clientIp = extractClientIp(request);
        if (!rateLimitingService.tryAcquireRegister(clientIp)) {
            long retryAfter = rateLimitingService.getRetryAfterSeconds(clientIp, null);
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .header("Retry-After", String.valueOf(retryAfter))
                    .body(Map.of(
                            "error", "Too Many Requests",
                            "message", "Too many registration attempts. Please try again in " + retryAfter + " seconds.",
                            "retryAfterSeconds", retryAfter));
        }

        String fullName        = body.getOrDefault("fullName", "").trim();
        String email           = body.getOrDefault("email", "").trim().toLowerCase();
        String password        = body.getOrDefault("password", "");
        String confirmPassword = body.getOrDefault("confirmPassword", "");

        // ── validation ────────────────────────────────────────────────────────
        if (fullName.isBlank()) {
            return bad("Full name is required.");
        }
        if (fullName.length() > 100) {
            return bad("Full name must not exceed 100 characters.");
        }
        if (email.length() > 255 || !EMAIL_RE.matcher(email).matches()) {
            return bad("A valid email address is required.");
        }
        if (password.length() < 8) {
            return bad("Password must be at least 8 characters.");
        }
        if (password.length() > 128) {
            return bad("Password must not exceed 128 characters.");
        }
        if (!password.equals(confirmPassword)) {
            return bad("Passwords do not match.");
        }

        // ── create user ───────────────────────────────────────────────────────
        AppUser user;
        try {
            user = userService.register(fullName, email, password);
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("error", "Conflict", "message", ex.getMessage()));
        }

        // ── auto-login after registration ─────────────────────────────────────
        authenticateAndSaveSession(user.getEmail(), password, request);

        return ResponseEntity.status(HttpStatus.CREATED).body(userView(user));
    }

    // ── POST /api/auth/login ──────────────────────────────────────────────────

    @PostMapping("/login")
    public ResponseEntity<Object> login(@RequestBody Map<String, String> body,
                                        HttpServletRequest request) {
        String rawEmail = body.getOrDefault("email", "").trim().toLowerCase();
        String password = body.getOrDefault("password", "");

        String clientIp = extractClientIp(request);
        if (!rateLimitingService.tryAcquireLogin(clientIp, rawEmail)) {
            long retryAfter = rateLimitingService.getRetryAfterSeconds(clientIp, rawEmail);
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .header("Retry-After", String.valueOf(retryAfter))
                    .body(Map.of(
                            "error", "Too Many Requests",
                            "message", "Too many login attempts. Please try again in " + retryAfter + " seconds.",
                            "retryAfterSeconds", retryAfter));
        }

        if (rawEmail.isBlank()) {
            return bad("Email is required.");
        }
        if (rawEmail.length() > 255) {
            return bad("Email must not exceed 255 characters.");
        }
        if (password.isBlank()) {
            return bad("Password is required.");
        }
        if (password.length() > 128) {
            return bad("Password must not exceed 128 characters.");
        }

        Authentication authentication;
        try {
            authentication = authenticateAndSaveSession(rawEmail, password, request);
        } catch (BadCredentialsException ex) {
            rateLimitingService.recordLoginFailure(clientIp, rawEmail);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Unauthorized", "message", "Invalid email or password."));
        }

        rateLimitingService.recordLoginSuccess(clientIp, rawEmail);

        String canonicalEmail = authentication.getName();
        AppUser user = userService.getByEmail(canonicalEmail);
        return ResponseEntity.ok(userView(user));
    }

    // ── POST /api/auth/logout ─────────────────────────────────────────────────

    @PostMapping("/logout")
    public ResponseEntity<Object> logout(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        SecurityContextHolder.clearContext();
        return ResponseEntity.ok(Map.of("message", "Logged out"));
    }

    // ── GET /api/auth/me ──────────────────────────────────────────────────────

    @GetMapping("/me")
    public ResponseEntity<Object> me() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()
                || "anonymousUser".equals(auth.getPrincipal())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Unauthorized", "message", "Not authenticated."));
        }
        String email = auth.getName();
        AppUser user = userService.getByEmail(email);
        return ResponseEntity.ok(userView(user));
    }

    // ── GET /api/auth/csrf ────────────────────────────────────────────────────

    @GetMapping("/csrf")
    public ResponseEntity<Map<String, String>> csrf(HttpServletRequest request) {
        CsrfToken token = (CsrfToken) request.getAttribute(CsrfToken.class.getName());
        if (token == null) {
            return ResponseEntity.ok(Map.of());
        }
        return ResponseEntity.ok(Map.of(
                "token", token.getToken(),
                "headerName", token.getHeaderName(),
                "parameterName", token.getParameterName()
        ));
    }

    // ── helpers ───────────────────────────────────────────────────────────────

    /**
     * Authenticates the supplied credentials, rotates the session ID to prevent
     * session fixation, and stores the resulting {@link SecurityContext} in the HTTP session.
     */
    private Authentication authenticateAndSaveSession(String email, String password,
                                                      HttpServletRequest request) {
        Authentication authentication = authManager.authenticate(
                new UsernamePasswordAuthenticationToken(email, password));

        // Rotate session ID to protect against session fixation attacks if a session exists
        if (request.getSession(false) != null) {
            request.changeSessionId();
        }

        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);

        // Persist the security context into the new HTTP session so subsequent
        // requests are recognised as authenticated.
        HttpSession session = request.getSession(true);
        session.setAttribute(
                HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY,
                context);

        return authentication;
    }

    private String extractClientIp(HttpServletRequest request) {
        String xForwardedFor = request.getHeader("X-Forwarded-For");
        if (xForwardedFor != null && !xForwardedFor.isBlank()) {
            return xForwardedFor.split(",")[0].trim();
        }
        return request.getRemoteAddr() != null ? request.getRemoteAddr() : "127.0.0.1";
    }

    private static Map<String, Object> userView(AppUser user) {
        return Map.of(
                "id",       user.getId(),
                "fullName", user.getFullName(),
                "email",    user.getEmail()
        );
    }

    private static ResponseEntity<Object> bad(String message) {
        return ResponseEntity.badRequest()
                .body(Map.of("error", "Bad Request", "message", message));
    }
}
