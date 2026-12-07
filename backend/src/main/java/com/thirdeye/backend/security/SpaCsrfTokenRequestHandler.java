package com.thirdeye.backend.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.security.web.csrf.CsrfTokenRequestHandler;
import org.springframework.security.web.csrf.XorCsrfTokenRequestAttributeHandler;
import org.springframework.util.StringUtils;

import java.util.function.Supplier;

/**
 * Spring Security CSRF token handler for Single Page Applications (SPAs).
 *
 * <p>Supports both:
 * <ul>
 *   <li>Raw {@code XSRF-TOKEN} cookie values submitted in {@code X-XSRF-TOKEN}</li>
 *   <li>XOR-masked tokens obtained from {@code GET /api/auth/csrf}</li>
 * </ul>
 */
public final class SpaCsrfTokenRequestHandler implements CsrfTokenRequestHandler {

    private final CsrfTokenRequestHandler plain = new CsrfTokenRequestAttributeHandler();
    private final CsrfTokenRequestHandler xor = new XorCsrfTokenRequestAttributeHandler();

    @Override
    public void handle(HttpServletRequest request, HttpServletResponse response, Supplier<CsrfToken> csrfToken) {
        this.xor.handle(request, response, csrfToken);
        // Render the token value to a cookie by causing the deferred token to be loaded
        csrfToken.get();
    }

    @Override
    public String resolveCsrfTokenValue(HttpServletRequest request, CsrfToken csrfToken) {
        String headerValue = request.getHeader("X-XSRF-TOKEN");
        if (!StringUtils.hasText(headerValue)) {
            headerValue = request.getHeader(csrfToken.getHeaderName());
        }
        if (StringUtils.hasText(headerValue)) {
            String unmasked = this.xor.resolveCsrfTokenValue(request, csrfToken);
            if (StringUtils.hasText(unmasked)) {
                return unmasked;
            }
            return this.plain.resolveCsrfTokenValue(request, csrfToken);
        }
        return this.xor.resolveCsrfTokenValue(request, csrfToken);
    }
}
