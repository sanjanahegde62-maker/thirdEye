package com.thirdeye.backend.controller;

import com.thirdeye.backend.dto.CreateProjectRequest;
import com.thirdeye.backend.entity.Project;
import com.thirdeye.backend.service.ProjectService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api/projects")
public class ProjectController {

    private final ProjectService projectService;

    public ProjectController(ProjectService projectService) { this.projectService = projectService; }

    @GetMapping
    public List<Project> getAllProjects(Principal principal) {
        return projectService.getAllProjects(principal.getName());
    }

    @GetMapping("/{id}")
    public Project getProjectById(@PathVariable Long id, Principal principal) {
        return projectService.getProjectById(id, principal.getName());
    }

    @PostMapping
    public Project createProject(@Valid @RequestBody CreateProjectRequest request, Principal principal) {
        return projectService.createProject(request.getName(), request.getDescription(), request.getRepositoryUrl(), principal.getName());
    }

    /**
     * Import a project from a GitHub repository URL.
     * Validates that the URL is a real GitHub HTTPS URL and that the user
     * has not already connected a project to that repository.
     */
    @PostMapping("/import")
    public Project importProject(@RequestBody ImportProjectRequest request, Principal principal) {
        return projectService.importProject(
                request.name(), request.repositoryUrl(), request.description(), principal.getName());
    }

    /** Typed request body for the import endpoint. */
    public record ImportProjectRequest(String name, String repositoryUrl, String description) {}

    @PatchMapping("/{id}")
    public Project updateProject(@PathVariable Long id,
                                 @Valid @RequestBody UpdateProjectRequest request,
                                 Principal principal) {
        return projectService.updateProject(
                id, request.name(), request.description(), request.repositoryUrl(), request.status(),
                principal.getName());
    }

    @DeleteMapping("/{id}")
    @org.springframework.web.bind.annotation.ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    public void deleteProject(@PathVariable Long id, Principal principal) {
        projectService.deleteProject(id, principal.getName());
    }

    public record UpdateProjectRequest(
            @jakarta.validation.constraints.Size(max = 160, message = "Project name must not exceed 160 characters")
            String name,
            @jakarta.validation.constraints.Size(max = 1000, message = "Description must not exceed 1000 characters")
            String description,
            @jakarta.validation.constraints.Size(max = 500, message = "Repository URL must not exceed 500 characters")
            String repositoryUrl,
            @jakarta.validation.constraints.Size(max = 40, message = "Status must not exceed 40 characters")
            String status
    ) {}
}
