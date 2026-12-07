package com.thirdeye.backend.controller;

import com.thirdeye.backend.entity.Review;
import com.thirdeye.backend.service.ProjectOwnershipService;
import com.thirdeye.backend.service.ReviewService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api")
public class ReviewController {
    private final ReviewService reviewService;
    private final ProjectOwnershipService ownershipService;
    public ReviewController(ReviewService reviewService, ProjectOwnershipService ownershipService) {
        this.reviewService = reviewService;
        this.ownershipService = ownershipService;
    }
    @GetMapping("/reviews")
    public List<Review> getAllMyReviews(Principal principal) {
        return reviewService.getReviewsByOwner(principal.getName());
    }
    @GetMapping("/projects/{projectId}/reviews")
    public List<Review> getReviewsByProject(@PathVariable Long projectId, Principal principal) {
        ownershipService.requireProjectOwner(projectId, principal.getName());
        return reviewService.getReviewsByProject(projectId);
    }
    @GetMapping("/reviews/{reviewId}")
    public Review getReviewById(@PathVariable Long reviewId, Principal principal) {
        ownershipService.requireReviewOwner(reviewId, principal.getName());
        return reviewService.getReviewById(reviewId);
    }
    @GetMapping(value = "/reviews/{reviewId}/diff", produces = "text/plain")
    public String getReviewDiff(@PathVariable Long reviewId, Principal principal) {
        ownershipService.requireReviewOwner(reviewId, principal.getName());
        String diff = reviewService.getReviewById(reviewId).getCodeDiff();
        return diff != null ? diff : "";
    }
    @PostMapping("/projects/{projectId}/reviews")
    @ResponseStatus(HttpStatus.CREATED)
    public Review createReview(@PathVariable Long projectId, @Valid @RequestBody CreateReviewRequest request,
                               Principal principal) {
        ownershipService.requireProjectOwner(projectId, principal.getName());
        return reviewService.createReview(projectId, request.getTitle(), request.getCodeDiff(),
                request.getFilesChanged(), request.getLinesAdded(), request.getLinesRemoved(), request.getCommits());
    }
    @PostMapping("/reviews/{reviewId}/analyze")
    public Review triggerAnalysis(@PathVariable Long reviewId, Principal principal) {
        ownershipService.requireReviewOwner(reviewId, principal.getName());
        return reviewService.triggerAnalysis(reviewId);
    }
    public static class CreateReviewRequest {
        @NotBlank(message = "title must not be blank")
        @Size(max = 255, message = "title must not exceed 255 characters")
        private String title;

        @Size(max = 100000, message = "codeDiff must not exceed 100,000 characters")
        private String codeDiff;

        @Min(value = 0, message = "filesChanged must be >= 0")
        private int filesChanged;

        @Min(value = 0, message = "linesAdded must be >= 0")
        private int linesAdded;

        @Min(value = 0, message = "linesRemoved must be >= 0")
        private int linesRemoved;

        @Min(value = 0, message = "commits must be >= 0")
        private int commits;
        public String getTitle() { return title; }
        public void setTitle(String title) { this.title = title; }
        public String getCodeDiff() { return codeDiff; }
        public void setCodeDiff(String codeDiff) { this.codeDiff = codeDiff; }
        public int getFilesChanged() { return filesChanged; }
        public void setFilesChanged(int filesChanged) { this.filesChanged = filesChanged; }
        public int getLinesAdded() { return linesAdded; }
        public void setLinesAdded(int linesAdded) { this.linesAdded = linesAdded; }
        public int getLinesRemoved() { return linesRemoved; }
        public void setLinesRemoved(int linesRemoved) { this.linesRemoved = linesRemoved; }
        public int getCommits() { return commits; }
        public void setCommits(int commits) { this.commits = commits; }
    }
}
