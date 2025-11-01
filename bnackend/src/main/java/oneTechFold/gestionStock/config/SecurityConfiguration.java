package oneTechFold.gestionStock.config;

import lombok.RequiredArgsConstructor;
import oneTechFold.gestionStock.auth.security.JwtAuthenticationFilter; // <-- adapte le chemin
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity // si tu utilises @PreAuthorize etc.
@RequiredArgsConstructor
public class SecurityConfiguration {

    /** Filtre JWT (défini dans le module auth) */
    private final JwtAuthenticationFilter jwtAuthFilter;
    /** Provider d'authentification (DAO, voir ApplicationConfig) */
    private final AuthenticationProvider authenticationProvider;

    // Centralise ici la whitelist d’URLs publiques
    private static final String[] PUBLIC_ENDPOINTS = new String[] {
            // Auth & docs
            "/api/auth/**",
            "/v3/api-docs/**",
            "/swagger-ui/**",
            "/swagger-ui.html",
            // Password reset page (static)
            "/reset-password.html",
            // Static
            "/",
            "/index.html",
            "/css/**",
            "/js/**",
            "/images/**",
            "/static/**"
    };

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                // CORS + CSRF
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .csrf(AbstractHttpConfigurer::disable)

                // Sessions stateless (JWT)
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))

                // Autorisations
                .authorizeHttpRequests(auth -> auth
                        // préflight CORS
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        // endpoints publics
                        .requestMatchers(PUBLIC_ENDPOINTS).permitAll()
                        // le reste nécessite un JWT valide
                        .anyRequest().authenticated()
                )

                // AuthN provider + filtre JWT
                .authenticationProvider(authenticationProvider)
                .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    /**
     * CORS unique (remplace WebConfig/addCorsMappings).
     * Ajuste origins pour ton front exact si possible au lieu de "*".
     */
    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration cfg = new CorsConfiguration();
        // ❗ Recommande d’énumérer précisément les origines de ton front (ex: http://localhost:4200)
        cfg.setAllowedOriginPatterns(List.of("*"));
        cfg.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        cfg.setAllowedHeaders(List.of("*"));
        cfg.setAllowCredentials(true);
        cfg.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", cfg);
        return source;
    }
}
