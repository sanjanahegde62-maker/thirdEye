package com.thirdeye.backend.controller;

import com.thirdeye.backend.entity.Finding;
import com.thirdeye.backend.service.FindingService;
import com.thirdeye.backend.service.ProjectOwnershipService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.security.Principal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/reviews/{reviewId}/findings")
public class FindingController {
    private final FindingService findingService;
    private final ProjectOwnershipService ownershipService;

    public FindingController(FindingService findingService, ProjectOwnershipService ownershipService) {
        this.findingService = findingService;
        this.ownershipService = ownershipService;
    }

    @GetMapping
    public List<Finding> getFindings(@PathVariable Long reviewId, Principal principal) {
        ownershipService.requireReviewOwner(reviewId, principal.getName());
        return findingService.getFindingsByReview(reviewId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Finding createFinding(@PathVariable Long reviewId, @Valid @RequestBody CreateFindingRequest request,
                                 Principal principal) {
        ownershipService.requireReviewOwner(reviewId, principal.getName());
        return findingService.createFinding(reviewId, request.getTitle(), request.getSeverity(),
                request.getCategory(), request.getFile(), request.getLine(), request.getDescription(), request.getSuggestion());
    }

    @RequestMapping(value = "/{findingId}/ignore", method = {RequestMethod.PATCH, RequestMethod.POST, RequestMethod.PUT})
    public Finding ignoreFinding(
            @PathVariable Long reviewId,
            @PathVariable Long findingId,
            @Valid @RequestBody(required = false) IgnoreFindingRequest request,
            Principal principal) {
        ownershipService.requireReviewOwner(reviewId, principal.getName());
        String reason = request != null ? request.getReason() : null;
        return findingService.ignoreFinding(reviewId, findingId, reason);
    }

    @RequestMapping(value = "/{findingId}/unignore", method = {RequestMethod.PATCH, RequestMethod.POST, RequestMethod.PUT})
    public Finding unignoreFinding(
            @PathVariable Long reviewId,
            @PathVariable Long findingId,
            Principal principal) {
        ownershipService.requireReviewOwner(reviewId, principal.getName());
        return findingService.unignoreFinding(reviewId, findingId);
    }

    @GetMapping("/summary")
    public Map<String, Object> getSummary(@PathVariable Long reviewId, Principal principal) {
        ownershipService.requireReviewOwner(reviewId, principal.getName());
        return findingService.getSummary(reviewId);
    }

    public static class CreateFindingRequest {
        @NotBlank(message = "title must not be blank")
        @Size(max = 255, message = "title must not exceed 255 characters")
        private String title;

        @Size(max = 50, message = "severity must not exceed 50 characters")
        private String severity;

        @Size(max = 100, message = "category must not exceed 100 characters")
        private String category;

        @Size(max = 500, message = "file must not exceed 500 characters")
        private String file;

        @Min(value = 0, message = "line must be >= 0")
        private int line;

        @Size(max = 5000, message = "description must not exceed 5000 characters")
        private String description;

        @Size(max = 5000, message = "suggestion must not exceed 5000 characters")
        private String suggestion;

        public String getTitle() { return title; }
        public void setTitle(String title) { this.title = title; }
        public String getSeverity() { return severity; }
        public void setSeverity(String severity) { this.severity = severity; }
        public String getCategory() { return category; }
        public void setCategory(String category) { this.category = category; }
        public String getFile() { return file; }
        public void setFile(String file) { this.file = file; }
        public int getLine() { return line; }
        public void setLine(int line) { this.line = line; }
        public String getDescription() { return description; }
        public void setDescription(String description) { this.description = description; }
        public String getSuggestion() { return suggestion; }
        public void setSuggestion(String suggestion) { this.suggestion = suggestion; }
    }

    public static class IgnoreFindingRequest {
        @Size(max = 1000, message = "reason must not exceed 1000 characters")
        private String reason;
        public String getReason() { return reason; }
        public void setReason(String reason) { this.reason = reason; }
    }
}
