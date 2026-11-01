package com.thirdeye.backend.repository;

import com.thirdeye.backend.entity.AppUser;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface AppUserRepository extends JpaRepository<AppUser, Long> {

    /**
     * Exact-match email lookup — used after login (email is already normalised
     * to lowercase by the time it reaches this call).
     */
    Optional<AppUser> findByEmail(String email);

    /**
     * Case-insensitive email lookup — used by {@code loadUserByUsername} so
     * that Spring Security's authentication manager can find accounts regardless
     * of how the email was stored (guards against legacy data or DB migrations).
     */
    @Query("select u from AppUser u where lower(trim(u.email)) = lower(trim(:email))")
    Optional<AppUser> findByEmailIgnoreCase(@Param("email") String email);

    @Query("select count(u) from AppUser u where lower(trim(u.email)) = lower(trim(:email))")
    long countByNormalizedEmail(@Param("email") String email);

    @Query("select count(u) from AppUser u where lower(trim(u.email)) = lower(trim(:email)) and u.id <> :id")
    long countByNormalizedEmailAndIdNot(@Param("email") String email, @Param("id") Long id);
}
