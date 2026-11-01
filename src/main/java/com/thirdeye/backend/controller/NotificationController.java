package com.thirdeye.backend.controller;

import com.thirdeye.backend.entity.AppUser;
import com.thirdeye.backend.entity.Notification;
import com.thirdeye.backend.service.AppUserService;
import com.thirdeye.backend.service.NotificationService;
import org.springframework.web.bind.annotation.*;
import java.security.Principal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {
    private final NotificationService service;
    private final AppUserService users;
    public NotificationController(NotificationService service, AppUserService users) {
        this.service = service;
        this.users = users;
    }
    @GetMapping
    public List<Notification> getAll(Principal principal) {
        return service.getByUserId(currentUser(principal).getId());
    }
    @GetMapping("/summary")
    public Map<String, Object> getSummary(Principal principal) {
        return service.getSummaryByUserId(currentUser(principal).getId());
    }
    @PatchMapping("/{id}/read")
    public Notification markRead(@PathVariable Long id, Principal principal) {
        return service.markReadByUserId(id, currentUser(principal).getId());
    }
    @PatchMapping("/read-all")
    public Map<String, Object> markAllRead(Principal principal) {
        Long userId = currentUser(principal).getId();
        service.markAllReadByUserId(userId);
        return service.getSummaryByUserId(userId);
    }
    private AppUser currentUser(Principal principal) { return users.getByEmail(principal.getName()); }
}
