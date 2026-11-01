package com.thirdeye.backend.service;

import com.thirdeye.backend.entity.AppUser;
import com.thirdeye.backend.entity.Project;
import com.thirdeye.backend.exception.ResourceNotFoundException;
import com.thirdeye.backend.repository.AppUserRepository;
import com.thirdeye.backend.repository.ProjectRepository;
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

    public ProjectService(ProjectRepository projectRepository, AppUserRepository userRepository) {
        this.projectRepository = projectRepository;
        this.userRepository = userRepository;
    }

    public List<Project> getAllProjects(String email) {
        return projectRepository.findAllByOwner_EmailOrderByIdAsc(email);
    }

    @Transactional
    public Project createProject(Project request, String email) {
        AppUser owner = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found."));
        Project project = new Project(request.getName(), request.getDescription(),
                request.getRepositoryUrl(), request.getStatus());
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
}
