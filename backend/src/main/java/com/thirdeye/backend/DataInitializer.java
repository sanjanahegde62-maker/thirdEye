package com.thirdeye.backend;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.boot.CommandLineRunner;

@Configuration
public class DataInitializer {
    /** Projects must be created by an authenticated owner; never seed global rows. */
    @Bean
    CommandLineRunner initializeProjects() {
        return args -> { };
    }
}
