package com.thirdeye.backend.service;

import com.thirdeye.backend.entity.AppUser;
import com.thirdeye.backend.entity.Project;
import com.thirdeye.backend.entity.Review;
import com.thirdeye.backend.exception.ResourceNotFoundException;
import com.thirdeye.backend.repository.AppUserRepository;
import com.thirdeye.backend.repository.FindingRepository;
import com.thirdeye.backend.repository.GeneratedTestRepository;
import com.thirdeye.backend.repository.ProjectRepository;
import com.thirdeye.backend.repository.ReviewRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.regex.Pattern;

@Service
public class ProjectService {

    /**
     * Matches standard GitHub HTTPS URLs:
     *   https://github.com/owner/repo
     *   https://github.com/owner/repo.git
     * Owner and repo must be non-empty.
     */
    private static final Pattern GITHUB_URL_PATTERN = Pattern.compile(
            "^https://github\\.com/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+(/?|\\.git)$"
    );

    private final ProjectRepository projectRepository;
    private final AppUserRepository userRepository;
    private final ReviewRepository reviewRepository;
    private final FindingRepository findingRepository;
    private final GeneratedTestRepository generatedTestRepository;

    public ProjectService(ProjectRepository projectRepository,
                          AppUserRepository userRepository,
                          ReviewRepository reviewRepository,
                          FindingRepository findingRepository,
                          GeneratedTestRepository generatedTestRepository) {
        this.projectRepository = projectRepository;
        this.userRepository = userRepository;
        this.reviewRepository = reviewRepository;
        this.findingRepository = findingRepository;
        this.generatedTestRepository = generatedTestRepository;
    }

    public List<Project> getAllProjects(String email) {
        return projectRepository.findAllByOwner_EmailOrderByIdAsc(email);
    }

    @Transactional
    public Project createProject(String name, String description, String repositoryUrl, String email) {
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Project name must not be blank.");
        }
        AppUser owner = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found."));
        Project project = new Project(name.trim(), description, repositoryUrl, "ACTIVE");
        project.setOwner(owner);
        return projectRepository.save(project);
    }

    @Transactional
    public Project createProject(Project request, String email) {
        if (request == null || request.getName() == null || request.getName().isBlank()) {
            throw new IllegalArgumentException("Project name must not be blank.");
        }
        AppUser owner = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found."));
        Project project = new Project(request.getName().trim(), request.getDescription(),
                request.getRepositoryUrl(), request.getStatus() != null ? request.getStatus() : "ACTIVE");
        project.setOwner(owner);
        return projectRepository.save(project);
    }

    /**
     * Creates a project from a typed import request with GitHub URL validation
     * and per-user duplicate repository detection.
     */
    @Transactional
    public Project importProject(String name, String repositoryUrl, String description, String email) {
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Project name must not be blank.");
        }
        if (repositoryUrl == null || repositoryUrl.isBlank()) {
            throw new IllegalArgumentException("Repository URL must not be blank.");
        }
        String trimmedUrl = repositoryUrl.trim();
        if (!GITHUB_URL_PATTERN.matcher(trimmedUrl).matches()) {
            throw new IllegalArgumentException(
                    "Repository URL must be a valid GitHub HTTPS URL " +
                    "(e.g. https://github.com/owner/repo).");
        }
        if (projectRepository.existsByOwner_EmailIgnoreCaseAndRepositoryUrlIgnoreCase(email, trimmedUrl)) {
            throw new IllegalArgumentException(
                    "You already have a project linked to that repository URL.");
        }

        AppUser owner = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found."));

        Project project = new Project(name.trim(), description, trimmedUrl, "ACTIVE");
        project.setOwner(owner);
        return projectRepository.save(project);
    }

    public Project getProjectById(Long id, String email) {
        return projectRepository.findByIdAndOwner_Email(id, email)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found with id: " + id));
    }

    @Transactional
    public Project updateProject(Long id, String name, String description, String repositoryUrl, String status, String email) {
        Project project = getProjectById(id, email);
        if (name != null) {
            if (name.isBlank()) {
                throw new IllegalArgumentException("Project name must not be blank.");
            }
            project.setName(name.trim());
        }
        if (description != null) {
            project.setDescription(description.trim().isEmpty() ? null : description.trim());
        }
        if (repositoryUrl != null) {
            project.setRepositoryUrl(repositoryUrl.trim().isEmpty() ? null : repositoryUrl.trim());
        }
        if (status != null && !status.isBlank()) {
            project.setStatus(status.trim().toUpperCase());
        }
        return projectRepository.save(project);
    }

    @Transactional
    public void deleteProject(Long id, String email) {
        Project project = getProjectById(id, email);
        List<Review> reviews = reviewRepository.findByProject_Id(project.getId());
        for (Review review : reviews) {
            generatedTestRepository.deleteByReview_Id(review.getId());
            findingRepository.deleteByReview_Id(review.getId());
        }
        reviewRepository.deleteAll(reviews);
        projectRepository.delete(project);
    }
}
