package oneTechFold.gestionStock.config;

import java.util.Optional;
import org.springframework.data.domain.AuditorAware;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import oneTechFold.gestionStock.auth.entity.User;
import org.springframework.security.core.userdetails.UserDetails;

/**
 * Provides the current authenticated username to Spring Data JPA auditing.
 * Falls back to "system" when no authentication is available (e.g., batch jobs).
 */
public class SecurityAuditorAware implements AuditorAware<String> {

    @Override
    public Optional<String> getCurrentAuditor() {
        try {
            Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
            if (authentication == null || !authentication.isAuthenticated() || authentication instanceof AnonymousAuthenticationToken) {
                return Optional.of("system");
            }

            Object principal = authentication.getPrincipal();
            if (principal instanceof User appUser) {
                // Prefer the human-readable name; fallback to email
                String name = appUser.getName();
                if (name != null && !name.isBlank()) return Optional.of(name);
                return Optional.ofNullable(appUser.getUsername());
            }
            if (principal instanceof UserDetails userDetails) {
                return Optional.ofNullable(userDetails.getUsername());
            }
            if (principal instanceof String s) {
                return Optional.ofNullable(s);
            }
            return Optional.of("system");
        } catch (Exception e) {
            return Optional.of("system");
        }
    }
}
