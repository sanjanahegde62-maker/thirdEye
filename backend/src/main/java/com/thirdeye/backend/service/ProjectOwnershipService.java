package com.thirdeye.backend.service;

import com.thirdeye.backend.exception.ResourceNotFoundException;
import com.thirdeye.backend.repository.GeneratedTestRepository;
import com.thirdeye.backend.repository.ProjectRepository;
import com.thirdeye.backend.repository.ReviewRepository;
import org.springframework.stereotype.Service;

@Service
public class ProjectOwnershipService {
    private final ProjectRepository projects;
    private final ReviewRepository reviews;
    private final GeneratedTestRepository tests;
    public ProjectOwnershipService(ProjectRepository projects, ReviewRepository reviews,
                                   GeneratedTestRepository tests) {
        this.projects = projects;
        this.reviews = reviews;
        this.tests = tests;
    }
    public void requireProjectOwner(Long projectId, String email) {
        if (projects.findByIdAndOwner_Email(projectId, email).isEmpty()) {
            throw new ResourceNotFoundException("Project not found with id: " + projectId);
        }
    }
    public void requireReviewOwner(Long reviewId, String email) {
        if (!reviews.existsByIdAndProject_Owner_Email(reviewId, email)) {
            throw new ResourceNotFoundException("Review not found with id: " + reviewId);
        }
    }
    public void requireGeneratedTestOwner(Long reviewId, Long testId, String email) {
        if (!tests.existsByIdAndReview_IdAndReview_Project_Owner_Email(testId, reviewId, email)) {
            throw new ResourceNotFoundException("Generated test not found.");
        }
    }
}
