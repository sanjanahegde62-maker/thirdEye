package com.thirdeye.backend.config;

import org.springframework.boot.EnvironmentPostProcessor;
import org.springframework.boot.SpringApplication;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Normalizes PostgreSQL connection strings supplied via {@code spring.datasource.url} /
 * {@code SPRING_DATASOURCE_URL} so that libpq-style URLs containing embedded credentials
 * (e.g. {@code postgresql://user:pass@host/db} or {@code jdbc:postgresql://user:pass@host/db})
 * are cleanly converted to standard PostgreSQL JDBC format without {@code user:pass@} in the URL.
 */
public class PostgresUrlEnvironmentPostProcessor implements EnvironmentPostProcessor {

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        String rawUrl = environment.getProperty("spring.datasource.url");
        if (rawUrl == null || rawUrl.isBlank()) {
            return;
        }

        String trimmed = rawUrl.trim();
        String normalizedUriStr = null;

        if (trimmed.startsWith("postgres://")) {
            normalizedUriStr = "postgresql://" + trimmed.substring("postgres://".length());
        } else if (trimmed.startsWith("postgresql://")) {
            normalizedUriStr = trimmed;
        } else if (trimmed.startsWith("jdbc:postgresql://") && trimmed.contains("@")) {
            normalizedUriStr = trimmed.substring("jdbc:".length());
        }

        if (normalizedUriStr == null) {
            return;
        }

        try {
            URI uri = URI.create(normalizedUriStr);
            String host = uri.getHost();
            if (host == null || host.isBlank()) {
                return;
            }

            StringBuilder jdbc = new StringBuilder("jdbc:postgresql://").append(host);
            if (uri.getPort() > 0) {
                jdbc.append(':').append(uri.getPort());
            }
            if (uri.getRawPath() != null) {
                jdbc.append(uri.getRawPath());
            }
            if (uri.getRawQuery() != null && !uri.getRawQuery().isBlank()) {
                jdbc.append('?').append(uri.getRawQuery());
            }

            Map<String, Object> overrides = new LinkedHashMap<>();
            overrides.put("spring.datasource.url", jdbc.toString());

            String userInfo = uri.getRawUserInfo();
            if (userInfo != null && !userInfo.isBlank()) {
                int colon = userInfo.indexOf(':');
                String user = colon >= 0 ? userInfo.substring(0, colon) : userInfo;
                String pass = colon >= 0 ? userInfo.substring(colon + 1) : "";

                overrides.put("spring.datasource.username", URLDecoder.decode(user, StandardCharsets.UTF_8));
                if (!pass.isEmpty()) {
                    overrides.put("spring.datasource.password", URLDecoder.decode(pass, StandardCharsets.UTF_8));
                }
            }

            environment.getPropertySources().addFirst(
                    new MapPropertySource("normalizedPostgresUrl", overrides)
            );
        } catch (IllegalArgumentException ignored) {
            // Leave invalid URIs untouched so standard Spring validation reports them clearly.
        }
    }
}
