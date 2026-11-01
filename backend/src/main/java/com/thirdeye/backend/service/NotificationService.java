package com.thirdeye.backend.service;

import com.thirdeye.backend.entity.Notification;
import com.thirdeye.backend.entity.Notification.EventType;
import com.thirdeye.backend.exception.ResourceNotFoundException;
import com.thirdeye.backend.repository.NotificationRepository;
import com.thirdeye.backend.repository.ReviewRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.Map;

@Service
public class NotificationService {
    private final NotificationRepository repo;
    private final ReviewRepository reviews;
    public NotificationService(NotificationRepository repo, ReviewRepository reviews) {
        this.repo = repo;
        this.reviews = reviews;
    }
    public List<Notification> getByUserId(Long userId) { return repo.findByUserIdOrderByCreatedAtDesc(userId); }
    public Map<String, Object> getSummaryByUserId(Long userId) {
        return Map.of("total", repo.countByUserId(userId), "unread", repo.countByUserIdAndReadFalse(userId));
    }
    @Transactional
    public Notification markReadByUserId(Long id, Long userId) {
        Notification notification = repo.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found: " + id));
        notification.setRead(true);
        return repo.save(notification);
    }
    @Transactional
    public void markAllReadByUserId(Long userId) { repo.markAllReadByUserId(userId); }
    /** Review notifications inherit the owning project account; unowned legacy rows are not broadcast. */
    @Transactional
    public void emit(EventType type, String title, String message, Long reviewId) {
        if (reviewId == null) return;
        reviews.findById(reviewId).map(review -> review.getProject().getOwner())
                .filter(owner -> owner != null)
                .ifPresent(owner -> repo.save(new Notification(type, title, message, reviewId, owner.getId())));
    }
    @Transactional
    public void emit(EventType type, String title, String message, Long reviewId, Long userId) {
        repo.save(new Notification(type, title, message, reviewId, userId));
    }
}
