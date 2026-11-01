package com.thirdeye.backend.repository;

import com.thirdeye.backend.entity.Project;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface ProjectRepository extends JpaRepository<Project, Long> {
    List<Project> findAllByOwner_EmailOrderByIdAsc(String email);
    Optional<Project> findByIdAndOwner_Email(Long id, String email);
    boolean existsByOwner_EmailIgnoreCaseAndRepositoryUrlIgnoreCase(String email, String repositoryUrl);
}
