package com.thirdeye.backend.controller;

import com.thirdeye.backend.entity.Finding;
import com.thirdeye.backend.service.FindingService;
import com.thirdeye.backend.service.ProjectOwnershipService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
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
            @RequestBody(required = false) IgnoreFindingRequest request,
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
        @NotBlank(message = "title must not be blank") private String title;
        private String severity;
        private String category;
        private String file;
        private int line;
        private String description;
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
        private String reason;
        public String getReason() { return reason; }
        public void setReason(String reason) { this.reason = reason; }
    }
}
