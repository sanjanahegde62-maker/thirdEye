package com.thirdeye.backend.security;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Iterator;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedDeque;

/**
 * In-memory sliding-window rate limiter for authentication endpoints.
 *
 * <p>Protects against credential stuffing and brute-force attacks on:
 * <ul>
 *   <li>{@code POST /api/auth/login} — tracked per client IP and per targeted account</li>
 *   <li>{@code POST /api/auth/register} — tracked per client IP</li>
 * </ul>
 *
 * <p>Does NOT lock accounts permanently; enforces a time-based sliding window cooldown
 * and returns standard HTTP 429 (Too Many Requests) with a {@code Retry-After} header.
 */
@Service
public class RateLimitingService {

    private static final Logger log = LoggerFactory.getLogger(RateLimitingService.class);

    @Value("${thirdeye.rate-limit.enabled:true}")
    private boolean enabled;

    @Value("${thirdeye.rate-limit.login.max-attempts:10}")
    private int loginMaxAttempts;

    @Value("${thirdeye.rate-limit.login.window-seconds:60}")
    private long loginWindowSeconds;

    @Value("${thirdeye.rate-limit.register.max-attempts:5}")
    private int registerMaxAttempts;

    @Value("${thirdeye.rate-limit.register.window-seconds:60}")
    private long registerWindowSeconds;

    // Sliding window of attempt timestamps per key
    private final Map<String, ConcurrentLinkedDeque<Long>> ipLoginAttempts = new ConcurrentHashMap<>();
    private final Map<String, ConcurrentLinkedDeque<Long>> emailLoginAttempts = new ConcurrentHashMap<>();
    private final Map<String, ConcurrentLinkedDeque<Long>> ipRegisterAttempts = new ConcurrentHashMap<>();

    /**
     * Checks if a login attempt is permitted for the given client IP and email.
     *
     * @return true if permitted; false if rate limit exceeded.
     */
    public boolean tryAcquireLogin(String clientIp, String email) {
        if (!enabled) return true;

        long now = Instant.now().getEpochSecond();
        String safeIp = normalizeKey(clientIp);
        String safeEmail = normalizeKey(email);

        if (isRateLimited(ipLoginAttempts, safeIp, loginMaxAttempts, loginWindowSeconds, now)) {
            log.warn("[RATE_LIMIT] Login rate limit exceeded for IP: {}", safeIp);
            return false;
        }

        if (safeEmail != null && !safeEmail.isEmpty()
                && isRateLimited(emailLoginAttempts, safeEmail, loginMaxAttempts, loginWindowSeconds, now)) {
            log.warn("[RATE_LIMIT] Login rate limit exceeded for target account: {}", safeEmail);
            return false;
        }

        return true;
    }

    /**
     * Records a failed login attempt for the given IP and email.
     */
    public void recordLoginFailure(String clientIp, String email) {
        if (!enabled) return;

        long now = Instant.now().getEpochSecond();
        recordAttempt(ipLoginAttempts, normalizeKey(clientIp), now);
        if (email != null && !email.isBlank()) {
            recordAttempt(emailLoginAttempts, normalizeKey(email), now);
        }
    }

    /**
     * Clears failed login attempts after a successful login.
     */
    public void recordLoginSuccess(String clientIp, String email) {
        if (clientIp != null) ipLoginAttempts.remove(normalizeKey(clientIp));
        if (email != null) emailLoginAttempts.remove(normalizeKey(email));
    }

    /**
     * Checks and records a registration attempt for the given client IP.
     */
    public boolean tryAcquireRegister(String clientIp) {
        if (!enabled) return true;

        long now = Instant.now().getEpochSecond();
        String safeIp = normalizeKey(clientIp);

        if (isRateLimited(ipRegisterAttempts, safeIp, registerMaxAttempts, registerWindowSeconds, now)) {
            log.warn("[RATE_LIMIT] Register rate limit exceeded for IP: {}", safeIp);
            return false;
        }

        recordAttempt(ipRegisterAttempts, safeIp, now);
        return true;
    }

    /**
     * Returns the remaining cooldown in seconds for a throttled IP or email.
     */
    public long getRetryAfterSeconds(String clientIp, String email) {
        long now = Instant.now().getEpochSecond();
        long ipRemaining = getRemainingCooldown(ipLoginAttempts, normalizeKey(clientIp), loginWindowSeconds, now);
        long emailRemaining = email != null
                ? getRemainingCooldown(emailLoginAttempts, normalizeKey(email), loginWindowSeconds, now)
                : 0;
        return Math.max(1, Math.max(ipRemaining, emailRemaining));
    }

    /**
     * Clears all in-memory tracking structures (for testing or administrative reset).
     */
    public void clear() {
        ipLoginAttempts.clear();
        emailLoginAttempts.clear();
        ipRegisterAttempts.clear();
    }

    public void setEnabled(boolean enabled) {
        this.enabled = enabled;
    }

    public void setLoginLimits(int maxAttempts, long windowSeconds) {
        this.loginMaxAttempts = maxAttempts;
        this.loginWindowSeconds = windowSeconds;
    }

    public void setRegisterLimits(int maxAttempts, long windowSeconds) {
        this.registerMaxAttempts = maxAttempts;
        this.registerWindowSeconds = windowSeconds;
    }

    // ── Internal sliding-window helpers ───────────────────────────────────────

    private boolean isRateLimited(Map<String, ConcurrentLinkedDeque<Long>> map,
                                  String key, int maxAttempts, long windowSeconds, long now) {
        if (key == null || key.isEmpty()) return false;
        ConcurrentLinkedDeque<Long> timestamps = map.get(key);
        if (timestamps == null) return false;

        pruneOldAttempts(timestamps, now - windowSeconds);
        return timestamps.size() >= maxAttempts;
    }

    private void recordAttempt(Map<String, ConcurrentLinkedDeque<Long>> map, String key, long now) {
        if (key == null || key.isEmpty()) return;
        map.computeIfAbsent(key, k -> new ConcurrentLinkedDeque<>()).addLast(now);
    }

    private long getRemainingCooldown(Map<String, ConcurrentLinkedDeque<Long>> map,
                                      String key, long windowSeconds, long now) {
        if (key == null || key.isEmpty()) return 0;
        ConcurrentLinkedDeque<Long> timestamps = map.get(key);
        if (timestamps == null || timestamps.isEmpty()) return 0;

        Long oldestInWindow = timestamps.peekFirst();
        if (oldestInWindow == null) return 0;
        long elapsed = now - oldestInWindow;
        return Math.max(0, windowSeconds - elapsed);
    }

    private void pruneOldAttempts(ConcurrentLinkedDeque<Long> timestamps, long cutoff) {
        Iterator<Long> it = timestamps.iterator();
        while (it.hasNext()) {
            if (it.next() < cutoff) {
                it.remove();
            } else {
                break; // timestamps are monotonically ordered
            }
        }
    }

    private static String normalizeKey(String key) {
        return key == null ? "" : key.trim().toLowerCase();
    }
}
