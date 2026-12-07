package com.thirdeye.backend.controller;

import com.thirdeye.backend.entity.AppUser;
import com.thirdeye.backend.entity.Finding;
import com.thirdeye.backend.entity.Project;
import com.thirdeye.backend.entity.Review;
import com.thirdeye.backend.repository.FindingRepository;
import com.thirdeye.backend.repository.ProjectRepository;
import com.thirdeye.backend.repository.ReviewRepository;
import com.thirdeye.backend.service.AppUserService;
import com.thirdeye.backend.service.NotificationService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.security.Principal;
import java.time.Instant;
import java.util.*;

/**
 * Aggregated workspace endpoints for Dashboard analytics, global Findings view,
 * and system/IBM Bob integration readiness status.
 */
@RestController
@RequestMapping("/api")
public class DashboardController {

    private final ProjectRepository projectRepository;
    private final ReviewRepository reviewRepository;
    private final FindingRepository findingRepository;
    private final NotificationService notificationService;
    private final AppUserService userService;

    public DashboardController(ProjectRepository projectRepository,
                               ReviewRepository reviewRepository,
                               FindingRepository findingRepository,
                               NotificationService notificationService,
                               AppUserService userService) {
        this.projectRepository = projectRepository;
        this.reviewRepository = reviewRepository;
        this.findingRepository = findingRepository;
        this.notificationService = notificationService;
        this.userService = userService;
    }

    @GetMapping("/dashboard/summary")
    public Map<String, Object> getDashboardSummary(Principal principal) {
        String email = principal.getName();
        AppUser user = userService.getByEmail(email);

        List<Project> projects = projectRepository.findAllByOwner_EmailOrderByIdAsc(email);
        List<Review> reviews = reviewRepository.findByProject_Owner_EmailOrderByIdDesc(email);
        List<Finding> findings = findingRepository.findByReview_Project_Owner_EmailOrderByIdDesc(email);

        long activeFindingsCount = 0;
        long ignoredFindingsCount = 0;
        Map<String, Long> severityCounts = new LinkedHashMap<>();
        severityCounts.put("critical", 0L);
        severityCounts.put("high", 0L);
        severityCounts.put("medium", 0L);
        severityCounts.put("low", 0L);

        Map<String, Long> categoryCounts = new LinkedHashMap<>();
        Map<Long, Long> activeFindingsByReview = new HashMap<>();

        for (Finding f : findings) {
            if (f.isIgnored()) {
                ignoredFindingsCount++;
                continue;
            }
            activeFindingsCount++;
            String sev = f.getSeverity() != null ? f.getSeverity().toLowerCase(Locale.ROOT) : "low";
            severityCounts.put(sev, severityCounts.getOrDefault(sev, 0L) + 1);

            String cat = f.getCategory() != null && !f.getCategory().isBlank() ? f.getCategory() : "Security";
            categoryCounts.put(cat, categoryCounts.getOrDefault(cat, 0L) + 1);

            if (f.getReview() != null) {
                Long rid = f.getReview().getId();
                activeFindingsByReview.put(rid, activeFindingsByReview.getOrDefault(rid, 0L) + 1);
            }
        }

        long completedReviews = reviews.stream().filter(r -> "COMPLETED".equalsIgnoreCase(r.getStatus())).count();
        long activeReviews = reviews.stream()
                .filter(r -> "PENDING".equalsIgnoreCase(r.getStatus()) || "ANALYZING".equalsIgnoreCase(r.getStatus()))
                .count();

        List<Map<String, Object>> recentReviews = new ArrayList<>();
        for (int i = 0; i < Math.min(8, reviews.size()); i++) {
            Review r = reviews.get(i);
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", r.getId());
            item.put("title", r.getTitle());
            item.put("status", r.getStatus());
            item.put("progress", r.getProgress());
            item.put("projectId", r.getProject() != null ? r.getProject().getId() : null);
            item.put("projectName", r.getProject() != null ? r.getProject().getName() : null);
            item.put("filesChanged", r.getFilesChanged());
            item.put("linesAdded", r.getLinesAdded());
            item.put("linesRemoved", r.getLinesRemoved());
            item.put("activeFindings", activeFindingsByReview.getOrDefault(r.getId(), 0L));
            item.put("createdAt", r.getCreatedAt());
            recentReviews.add(item);
        }

        Map<String, Object> notifSummary = notificationService.getSummaryByUserId(user.getId());

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("totalProjects", projects.size());
        out.put("totalReviews", reviews.size());
        out.put("completedReviews", completedReviews);
        out.put("activeReviews", activeReviews);
        out.put("totalFindings", findings.size());
        out.put("activeFindings", activeFindingsCount);
        out.put("ignoredFindings", ignoredFindingsCount);
        out.put("severityCounts", severityCounts);
        out.put("categoryCounts", categoryCounts);
        out.put("recentReviews", recentReviews);
        out.put("unreadNotifications", notifSummary.getOrDefault("unread", 0));
        return out;
    }

    @GetMapping("/findings")
    public List<Map<String, Object>> getAllFindings(
            @RequestParam(required = false) Long projectId,
            @RequestParam(required = false) Long reviewId,
            @RequestParam(required = false) String severity,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String q,
            Principal principal) {

        String email = principal.getName();
        List<Finding> findings = findingRepository.findByReview_Project_Owner_EmailOrderByIdDesc(email);
        String query = q != null ? q.trim().toLowerCase(Locale.ROOT) : "";

        List<Map<String, Object>> results = new ArrayList<>();
        for (Finding f : findings) {
            Review r = f.getReview();
            Project p = r != null ? r.getProject() : null;

            if (projectId != null && (p == null || !projectId.equals(p.getId()))) continue;
            if (reviewId != null && (r == null || !reviewId.equals(r.getId()))) continue;
            if (severity != null && !severity.isBlank() && !"all".equalsIgnoreCase(severity)) {
                if (f.getSeverity() == null || !f.getSeverity().equalsIgnoreCase(severity)) continue;
            }
            if ("active".equalsIgnoreCase(status) && f.isIgnored()) continue;
            if ("ignored".equalsIgnoreCase(status) && !f.isIgnored()) continue;
            if (!query.isEmpty()) {
                String haystack = String.join(" ",
                        safe(f.getTitle()),
                        safe(f.getCategory()),
                        safe(f.getFile()),
                        safe(f.getDescription()),
                        p != null ? safe(p.getName()) : "",
                        r != null ? safe(r.getTitle()) : ""
                ).toLowerCase(Locale.ROOT);
                if (!haystack.contains(query)) continue;
            }

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", f.getId());
            row.put("title", f.getTitle());
            row.put("severity", f.getSeverity());
            row.put("category", f.getCategory());
            row.put("file", f.getFile());
            row.put("line", f.getLine());
            row.put("description", f.getDescription());
            row.put("suggestion", f.getSuggestion());
            row.put("ignored", f.isIgnored());
            row.put("ignoredReason", f.getIgnoredReason());
            row.put("ignoredAt", f.getIgnoredAt());
            row.put("reviewId", r != null ? r.getId() : null);
            row.put("reviewTitle", r != null ? r.getTitle() : null);
            row.put("reviewCreatedAt", r != null ? r.getCreatedAt() : null);
            row.put("projectId", p != null ? p.getId() : null);
            row.put("projectName", p != null ? p.getName() : null);
            results.add(row);
        }
        return results;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of(
                "status", "UP",
                "service", "thirdeye-backend",
                "timestamp", Instant.now().toString()
        );
    }

    @GetMapping("/system/status")
    public Map<String, Object> getSystemStatus() {
        Map<String, Object> status = new LinkedHashMap<>();
        status.put("status", "UP");
        status.put("service", "thirdeye-backend");
        status.put("engine", "ThirdEye Static Analysis Engine");
        status.put("rules", List.of("SQLI-001", "CRED-001", "EXEC-001", "DESER-001"));
        status.put("mcpServer", Map.of(
                "protocol", "Model Context Protocol (stdio)",
                "package", "thirdeye-mcp",
                "tools", List.of("list_projects", "list_reviews", "get_review", "create_review",
                        "get_findings", "get_findings_summary", "trigger_analysis", "get_tests", "generate_tests")
        ));
        status.put("timestamp", Instant.now().toString());
        return status;
    }

    private static String safe(String s) {
        return s != null ? s : "";
    }
}
