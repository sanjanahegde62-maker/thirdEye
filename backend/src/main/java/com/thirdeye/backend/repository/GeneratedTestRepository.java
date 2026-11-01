package com.thirdeye.backend.repository;

import com.thirdeye.backend.entity.GeneratedTest;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

public interface GeneratedTestRepository extends JpaRepository<GeneratedTest, Long> {

    boolean existsByIdAndReview_IdAndReview_Project_Owner_Email(Long id, Long reviewId, String email);

    List<GeneratedTest> findByReview_Id(Long reviewId);

    @Transactional
    void deleteByReview_Id(Long reviewId);
}
