package com.thirdeye.backend.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * Filter that triggers resolution of the deferred {@link CsrfToken} so that Spring Security's
 * {@code CookieCsrfTokenRepository} writes the {@code XSRF-TOKEN} cookie into the HTTP response.
 */
public final class CsrfCookieFilter extends OncePerRequestFilter {

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain)
            throws ServletException, IOException {

        CsrfToken csrfToken = (CsrfToken) request.getAttribute(CsrfToken.class.getName());
        if (csrfToken != null) {
            // Render the token value to a cookie by resolving the deferred token
            csrfToken.getToken();
        }

        filterChain.doFilter(request, response);
    }
}
