package com.thirdeye.backend;

import com.thirdeye.backend.entity.AppUser;
import com.thirdeye.backend.entity.Project;
import com.thirdeye.backend.entity.Review;
import com.thirdeye.backend.repository.AppUserRepository;
import com.thirdeye.backend.repository.ProjectRepository;
import com.thirdeye.backend.repository.ReviewRepository;
import com.thirdeye.backend.security.RateLimitingService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class SecurityHardeningTests {

    @Autowired MockMvc mockMvc;
    @Autowired AppUserRepository userRepo;
    @Autowired ProjectRepository projectRepo;
    @Autowired ReviewRepository reviewRepo;
    @Autowired RateLimitingService rateLimitingService;
    @Autowired PasswordEncoder passwordEncoder;

    private static final String TEST_EMAIL = "security-test@thirdeye.local";
    private static final String TEST_PASSWORD = "ValidPassword123!";

    @BeforeEach
    void setUp() {
        reviewRepo.deleteAll();
        projectRepo.deleteAll();
        userRepo.findAll().stream()
                .filter(u -> u.getEmail().contains("security-test") || u.getEmail().contains("ratelimit"))
                .forEach(u -> userRepo.delete(u));

        AppUser user = new AppUser("Security Test User", TEST_EMAIL, passwordEncoder.encode(TEST_PASSWORD));
        userRepo.save(user);
    }

    // ── 1. CSRF Protection ───────────────────────────────────────────────────

    @Test
    @DisplayName("State-changing POST without CSRF token is rejected with 403 Forbidden")
    void mutatingPostWithoutCsrf_returns403() throws Exception {
        mockMvc.perform(post("/api/projects")
                        .with(user(TEST_EMAIL).roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"CSRF Test\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("State-changing POST with CSRF token is accepted")
    void mutatingPostWithCsrf_succeeds() throws Exception {
        mockMvc.perform(post("/api/projects")
                        .with(user(TEST_EMAIL).roles("USER"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"CSRF Valid Project\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("CSRF Valid Project"));
    }

    @Test
    @DisplayName("Safe GET requests do not require CSRF token")
    void safeGetDoesNotRequireCsrf() throws Exception {
        mockMvc.perform(get("/api/projects")
                        .with(user(TEST_EMAIL).roles("USER")))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("CSRF token endpoint GET /api/auth/csrf returns token and header name")
    void getCsrfTokenEndpoint_returnsToken() throws Exception {
        mockMvc.perform(get("/api/auth/csrf").secure(true))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isString())
                .andExpect(jsonPath("$.headerName").value("X-CSRF-TOKEN"))
                .andExpect(jsonPath("$.parameterName").value("_csrf"));
    }

    // ── 2. Session Fixation Protection ────────────────────────────────────────

    @Test
    @DisplayName("Login rotates session ID to prevent session fixation attacks")
    void loginRotatesSessionId() throws Exception {
        // Create an existing unauthenticated session (pre-session)
        MvcResult preResult = mockMvc.perform(get("/api/auth/csrf"))
                .andExpect(status().isOk())
                .andReturn();

        MockHttpSession initialSession = (MockHttpSession) preResult.getRequest().getSession(true);
        assertThat(initialSession).isNotNull();
        String preLoginSessionId = initialSession.getId();

        // Perform login using that session
        MvcResult loginResult = mockMvc.perform(post("/api/auth/login")
                        .session(initialSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + TEST_EMAIL + "\",\"password\":\"" + TEST_PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andReturn();

        MockHttpSession postLoginSession = (MockHttpSession) loginResult.getRequest().getSession(false);
        assertThat(postLoginSession).isNotNull();
        String postLoginSessionId = postLoginSession.getId();

        assertThat(postLoginSessionId)
                .as("Session ID must change on login to prevent session fixation")
                .isNotEqualTo(preLoginSessionId);
    }

    // ── 3. Rate Limiting ─────────────────────────────────────────────────────

    @Test
    @DisplayName("Rate limiting rejects excessive login attempts with 429 and Retry-After header")
    void excessiveLoginAttempts_returns429WithRetryAfter() throws Exception {
        String testIp = "198.51.100.55";
        String targetEmail = "ratelimit-login@thirdeye.local";

        try {
            rateLimitingService.setLoginLimits(3, 60);
            for (int i = 0; i < 3; i++) {
                rateLimitingService.recordLoginFailure(testIp, targetEmail);
            }

            // The next attempt must be blocked with HTTP 429
            mockMvc.perform(post("/api/auth/login")
                            .with(req -> {
                                req.setRemoteAddr(testIp);
                                return req;
                            })
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"email\":\"" + targetEmail + "\",\"password\":\"WrongPassword\"}"))
                    .andExpect(status().isTooManyRequests())
                    .andExpect(header().exists("Retry-After"))
                    .andExpect(jsonPath("$.error").value("Too Many Requests"))
                    .andExpect(jsonPath("$.retryAfterSeconds").isNumber());
        } finally {
            rateLimitingService.setLoginLimits(100, 60);
            rateLimitingService.clear();
        }
    }

    @Test
    @DisplayName("Rate limiting rejects excessive registration attempts with 429 and Retry-After header")
    void excessiveRegisterAttempts_returns429WithRetryAfter() throws Exception {
        String testIp = "198.51.100.77";

        try {
            rateLimitingService.setRegisterLimits(2, 60);
            for (int i = 0; i < 2; i++) {
                rateLimitingService.tryAcquireRegister(testIp);
            }

            mockMvc.perform(post("/api/auth/register")
                            .with(req -> {
                                req.setRemoteAddr(testIp);
                                return req;
                            })
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"fullName\":\"Rate\",\"email\":\"rl@thirdeye.local\",\"password\":\"Pass123!\",\"confirmPassword\":\"Pass123!\"}"))
                    .andExpect(status().isTooManyRequests())
                    .andExpect(header().exists("Retry-After"))
                    .andExpect(jsonPath("$.error").value("Too Many Requests"));
        } finally {
            rateLimitingService.setRegisterLimits(100, 60);
            rateLimitingService.clear();
        }
    }

    // ── 4. Authorization & IDOR Isolation ────────────────────────────────────

    @Test
    @DisplayName("Unauthenticated access to /api/profile is rejected with 401 Unauthorized")
    void unauthenticatedProfile_returns401() throws Exception {
        mockMvc.perform(get("/api/profile"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Unauthenticated access to /api/profile/me is rejected with 401 Unauthorized")
    void unauthenticatedProfileMe_returns401() throws Exception {
        mockMvc.perform(get("/api/profile/me"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("User B accessing User A's project returns 404 Not Found to prevent IDOR")
    void userCannotAccessAnotherUsersProject() throws Exception {
        AppUser owner = userRepo.findByEmail(TEST_EMAIL).orElseThrow();
        Project ownedProject = saveProjectForUser(owner, "Private Project");

        String otherEmail = "security-other@thirdeye.local";
        userRepo.save(new AppUser("Other User", otherEmail, passwordEncoder.encode("Secret123!")));

        mockMvc.perform(get("/api/projects/" + ownedProject.getId())
                        .with(user(otherEmail).roles("USER")))
                .andExpect(status().isNotFound());
    }

    // ── 5. Input Validation ───────────────────────────────────────────────────

    @Test
    @DisplayName("Blank project name is rejected with 400 Bad Request")
    void blankProjectName_returns400() throws Exception {
        mockMvc.perform(post("/api/projects")
                        .with(user(TEST_EMAIL).roles("USER"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"   \",\"description\":\"desc\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Project name exceeding 100 characters is rejected with 400 Bad Request")
    void oversizedProjectName_returns400() throws Exception {
        String longName = "A".repeat(105);
        mockMvc.perform(post("/api/projects")
                        .with(user(TEST_EMAIL).roles("USER"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"" + longName + "\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Code diff exceeding 100,000 characters is rejected with 400 Bad Request")
    void oversizedDiff_returns400() throws Exception {
        AppUser owner = userRepo.findByEmail(TEST_EMAIL).orElseThrow();
        Project project = saveProjectForUser(owner, "Diff Project");

        String oversizedDiff = "A".repeat(100005); // > 100,000 characters
        assertThat(oversizedDiff.length()).isGreaterThan(100000);

        mockMvc.perform(post("/api/projects/" + project.getId() + "/reviews")
                        .with(user(TEST_EMAIL).roles("USER"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Big Diff\",\"codeDiff\":\"" + oversizedDiff + "\"}"))
                .andExpect(status().isBadRequest());
    }

    // ── 6. Password Hash Concealment ──────────────────────────────────────────

    @Test
    @DisplayName("AppUser passwordHash is never exposed in API responses")
    void passwordHashIsNotExposedInApiResponses() throws Exception {
        mockMvc.perform(get("/api/auth/me")
                        .with(user(TEST_EMAIL)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.passwordHash").doesNotExist())
                .andExpect(jsonPath("$.email").value(TEST_EMAIL));
    }

    private Project saveProjectForUser(AppUser owner, String name) {
        Project project = new Project(name, "desc", "https://github.com/priv", "ACTIVE");
        project.setOwner(owner);
        return projectRepo.save(project);
    }

    // ── 7. Security Headers ──────────────────────────────────────────────────

    @Test
    @DisplayName("Security response headers are strictly set")
    void securityHeadersArePresent() throws Exception {
        mockMvc.perform(get("/api/auth/csrf").secure(true))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("X-Frame-Options", "DENY"))
                .andExpect(header().exists("Strict-Transport-Security"))
                .andExpect(header().string("Referrer-Policy", "strict-origin-when-cross-origin"))
                .andExpect(header().exists("Content-Security-Policy"));
    }
}
