package com.thirdeye.backend.controller;

import com.thirdeye.backend.entity.Project;
import com.thirdeye.backend.service.ProjectService;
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
    public Project createProject(@RequestBody Project project, Principal principal) {
        return projectService.createProject(project, principal.getName());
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
}
