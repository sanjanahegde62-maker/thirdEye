package com.thirdeye.backend.controller;

import com.thirdeye.backend.entity.GeneratedTest;
import com.thirdeye.backend.service.ProjectOwnershipService;
import com.thirdeye.backend.service.TestGenerationService;
import com.thirdeye.backend.service.TestReadinessService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.security.Principal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/reviews/{reviewId}/tests")
public class TestController {
    private final TestGenerationService testGenerationService;
    private final TestReadinessService testReadinessService;
    private final ProjectOwnershipService ownershipService;
    public TestController(TestGenerationService testGenerationService, TestReadinessService testReadinessService,
                          ProjectOwnershipService ownershipService) {
        this.testGenerationService = testGenerationService;
        this.testReadinessService = testReadinessService;
        this.ownershipService = ownershipService;
    }
    @GetMapping
    public List<GeneratedTest> getTests(@PathVariable Long reviewId, Principal principal) {
        ownershipService.requireReviewOwner(reviewId, principal.getName());
        return testGenerationService.getTestsForReview(reviewId);
    }
    @PostMapping("/generate")
    @ResponseStatus(HttpStatus.CREATED)
    public List<GeneratedTest> generateTests(@PathVariable Long reviewId, Principal principal) {
        ownershipService.requireReviewOwner(reviewId, principal.getName());
        return testGenerationService.generateTests(reviewId);
    }
    @PostMapping("/{testId}/readiness")
    public Map<String, Object> checkReadiness(@PathVariable Long reviewId, @PathVariable Long testId,
                                              Principal principal) {
        ownershipService.requireReviewOwner(reviewId, principal.getName());
        ownershipService.requireGeneratedTestOwner(reviewId, testId, principal.getName());
        return testReadinessService.checkReadiness(reviewId, testId);
    }
}
