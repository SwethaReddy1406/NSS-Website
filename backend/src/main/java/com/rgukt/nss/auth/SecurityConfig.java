
package com.rgukt.nss.auth;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Value("${app.cookie.same-site:Lax}")
    private String cookieSameSite;

    @Value("${app.cookie.secure:false}")
    private boolean cookieSecure;

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {

        http
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))

            .csrf(csrf -> {
                CookieCsrfTokenRepository repository =
                    CookieCsrfTokenRepository.withHttpOnlyFalse();

                repository.setCookieCustomizer(cookie -> cookie
                    .sameSite(cookieSameSite)
                    .secure(cookieSecure)
                );

                csrf.csrfTokenRepository(repository);
            })

            .authorizeHttpRequests(auth -> auth

                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()

                // Authentication
                .requestMatchers(
                    "/api/auth/login",
                    "/api/auth/csrf"
                ).permitAll()

                // Public GET APIs
                .requestMatchers(HttpMethod.GET, "/api/health").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/statistics").permitAll()
                .requestMatchers(
                    HttpMethod.GET,
                    "/api/notifications/public/announcements"
                ).permitAll()

                .requestMatchers(
                    HttpMethod.POST,
                    "/api/statistics/visit"
                ).permitAll()

                .requestMatchers(
                    HttpMethod.GET,
                    "/api/activities"
                ).permitAll()

                .requestMatchers(
                    HttpMethod.GET,
                    "/uploads/activities/**"
                ).permitAll()

                .requestMatchers(
                    HttpMethod.GET,
                    "/api/units",
                    "/api/units/**"
                ).permitAll()

                // Public POST APIs
                .requestMatchers(
                    HttpMethod.POST,
                    "/api/contact"
                ).permitAll()

                .requestMatchers(
                    HttpMethod.POST,
                    "/api/volunteers"
                ).permitAll()

                .requestMatchers(
                    HttpMethod.POST,
                    "/api/volunteer-activation/activate"
                ).permitAll()

                // Coordinator-only APIs
                .requestMatchers(
                    HttpMethod.GET,
                    "/api/activities/admin"
                ).hasRole("COORDINATOR")

                .requestMatchers(
                    "/api/documentation/**"
                ).hasRole("COORDINATOR")

                .requestMatchers(
                    "/api/activities/**",
                    "/api/events/**",
                    "/api/contact/**",
                    "/api/volunteers/**",
                    "/api/attendance/**",
                    "/api/volunteer-activation/**"
                ).hasRole("COORDINATOR")

                // Volunteer-only APIs
                .requestMatchers(
                    HttpMethod.GET,
                    "/api/attendance/my"
                ).hasRole("VOLUNTEER")

                .requestMatchers(
                    HttpMethod.GET,
                    "/api/volunteers/my-profile"
                ).hasRole("VOLUNTEER")

                // Everything else requires authentication
                .anyRequest().authenticated()
            );

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {

        CorsConfiguration configuration = new CorsConfiguration();

        configuration.setAllowedOrigins(List.of(
            "http://localhost:5173",
            "http://localhost:5174",
            "https://nss-website-1-z1sv.onrender.com"
        ));

        configuration.setAllowCredentials(true);

        configuration.setAllowedMethods(List.of(
            "GET",
            "POST",
            "PUT",
            "DELETE",
            "PATCH",
            "OPTIONS"
        ));

        configuration.setAllowedHeaders(List.of(
            "Authorization",
            "Content-Type",
            "X-XSRF-TOKEN",
            "X-Requested-With"
        ));

        configuration.setExposedHeaders(List.of("Authorization"));

        UrlBasedCorsConfigurationSource source =
            new UrlBasedCorsConfigurationSource();

        source.registerCorsConfiguration("/**", configuration);

        return source;
    }
}

