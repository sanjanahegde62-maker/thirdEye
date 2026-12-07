package com.thirdeye.backend;

import com.thirdeye.backend.entity.AppUser;
import com.thirdeye.backend.entity.Finding;
import com.thirdeye.backend.entity.Project;
import com.thirdeye.backend.entity.Review;
import com.thirdeye.backend.repository.AppUserRepository;
import com.thirdeye.backend.repository.FindingRepository;
import com.thirdeye.backend.repository.ProjectRepository;
import com.thirdeye.backend.repository.ReviewRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.hamcrest.Matchers.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class WorkspaceEnhancementTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private AppUserRepository userRepository;
    @Autowired private ProjectRepository projectRepository;
    @Autowired private ReviewRepository reviewRepository;
    @Autowired private FindingRepository findingRepository;
    @Autowired private PasswordEncoder passwordEncoder;

    private MockHttpSession loginAs(String email, String fullName) throws Exception {
        if (userRepository.findByEmail(email).isEmpty()) {
            userRepository.save(new AppUser(fullName, email, passwordEncoder.encode("Password123!")));
        }
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"Password123!\"}"))
                .andExpect(status().isOk())
                .andReturn();
        return (MockHttpSession) res.getRequest().getSession(false);
    }

    @Test
    void postgresUrlPostProcessorStripsEmbeddedCredentials() {
        org.springframework.mock.env.MockEnvironment env = new org.springframework.mock.env.MockEnvironment()
                .withProperty("spring.datasource.url",
                        "jdbc:postgresql://myuser:mysecret@ep-host.aws.neon.tech/neondb?sslmode=require");

        new com.thirdeye.backend.config.PostgresUrlEnvironmentPostProcessor()
                .postProcessEnvironment(env, new org.springframework.boot.SpringApplication(ThirdeyeBackendApplication.class));

        org.junit.jupiter.api.Assertions.assertEquals(
                "jdbc:postgresql://ep-host.aws.neon.tech/neondb?sslmode=require",
                env.getProperty("spring.datasource.url"));
        org.junit.jupiter.api.Assertions.assertEquals("myuser", env.getProperty("spring.datasource.username"));
        org.junit.jupiter.api.Assertions.assertEquals("mysecret", env.getProperty("spring.datasource.password"));
    }

    @Test
    void healthEndpointIsPublicAndReturnsUp() throws Exception {
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.service").value("thirdeye-backend"));
    }

    @Test
    void systemStatusRequiresAuthAndReturnsUp() throws Exception {
        mockMvc.perform(get("/api/system/status"))
                .andExpect(status().isUnauthorized());

        MockHttpSession session = loginAs("ws-sys@example.com", "Sys Tester");
        mockMvc.perform(get("/api/system/status").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.rules", hasItem("SQLI-001")));
    }

    @Test
    void projectUpdateAndDeleteRespectOwnership() throws Exception {
        MockHttpSession ownerSession = loginAs("ws-owner@example.com", "Owner");
        MockHttpSession otherSession = loginAs("ws-other@example.com", "Other");

        AppUser owner = userRepository.findByEmail("ws-owner@example.com").orElseThrow();
        Project proj = new Project("Original Name", "Desc", null, "ACTIVE");
        proj.setOwner(owner);
        proj = projectRepository.save(proj);

        // Other user cannot update or delete
        mockMvc.perform(patch("/api/projects/" + proj.getId())
                        .session(otherSession)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Hijacked\"}"))
                .andExpect(status().isNotFound());

        mockMvc.perform(delete("/api/projects/" + proj.getId())
                        .session(otherSession)
                        .with(csrf()))
                .andExpect(status().isNotFound());

        // Owner can update and delete
        mockMvc.perform(patch("/api/projects/" + proj.getId())
                        .session(ownerSession)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Updated Name\",\"status\":\"ARCHIVED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Updated Name"))
                .andExpect(jsonPath("$.status").value("ARCHIVED"));

        mockMvc.perform(delete("/api/projects/" + proj.getId())
                        .session(ownerSession)
                        .with(csrf()))
                .andExpect(status().isNoContent());
    }

    @Test
    void dashboardAndGlobalFindingsIsolateUsersAndExcludeIgnored() throws Exception {
        MockHttpSession aliceSession = loginAs("ws-alice@example.com", "Alice");
        MockHttpSession bobSession = loginAs("ws-bob@example.com", "Bob");

        AppUser alice = userRepository.findByEmail("ws-alice@example.com").orElseThrow();
        Project p = new Project("Alice App", "Desc", null, "ACTIVE");
        p.setOwner(alice);
        p = projectRepository.save(p);

        Review r = new Review(p, "PR #1", "+String q = \"SELECT * FROM t WHERE id=\" + id;");
        r.setStatus("COMPLETED");
        r = reviewRepository.save(r);

        Finding active = new Finding(r, "SQL Injection", "critical", "Security", "Dao.java", 10, "desc", "fix");
        Finding suppressed = new Finding(r, "Hardcoded Secret", "high", "Security", "Cfg.java", 4, "desc", "fix");
        suppressed.setIgnored(true);
        suppressed.setIgnoredReason("Test fixture");
        findingRepository.save(active);
        findingRepository.save(suppressed);

        // Alice sees 1 active and 1 ignored
        mockMvc.perform(get("/api/dashboard/summary").session(aliceSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activeFindings").value(greaterThanOrEqualTo(1)))
                .andExpect(jsonPath("$.ignoredFindings").value(greaterThanOrEqualTo(1)));

        mockMvc.perform(get("/api/findings?status=active").session(aliceSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].title", hasItem("SQL Injection")))
                .andExpect(jsonPath("$[*].title", not(hasItem("Hardcoded Secret"))));

        // Bob sees none of Alice's findings or reviews
        mockMvc.perform(get("/api/findings").session(bobSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        mockMvc.perform(get("/api/reviews").session(bobSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
    }
}
