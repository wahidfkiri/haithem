package oneTechFold.gestionStock.management.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;

import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.PreRemove;
import org.springframework.data.annotation.CreatedBy;
// import org.springframework.data.annotation.LastModifiedBy;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.userdetails.UserDetails;
import oneTechFold.gestionStock.auth.entity.User;


@Data
@NoArgsConstructor
@AllArgsConstructor
@MappedSuperclass
@EntityListeners(AuditingEntityListener.class)
public abstract class BaseEntity {
    
    @Column(name = "create_at")
    private LocalDateTime createAt;
    
    @Column(name = "update_at")
    private LocalDateTime updateAt;

    @Column(name = "create_by")
    @CreatedBy
    private String createBy;
    
    @Column(name = "update_by")
    private String updateBy;
    
    @Column(name = "is_deleted")
    private Boolean isDeleted = false;

    @PrePersist
    protected void onCreate() {
        // Only set creation metadata on insert
        this.createAt = LocalDateTime.now();
        // Leave updateAt/updateBy null until the first update occurs
    }

    @PreUpdate
    protected void onUpdate() {
        this.updateAt = LocalDateTime.now();
        this.updateBy = resolveCurrentAuditorName();
    }

    @PreRemove
    protected void onRemove() {
        this.updateAt = LocalDateTime.now();
        this.updateBy = resolveCurrentAuditorName();
    }

    /**
     * Resolve the current authenticated user's display name for auditing.
     * Prefer application User.getName(); fall back to username/string; default to "system".
     */
    private String resolveCurrentAuditorName() {
        try {
            Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
            if (authentication == null || !authentication.isAuthenticated() || authentication instanceof AnonymousAuthenticationToken) {
                return "system";
            }

            Object principal = authentication.getPrincipal();
            if (principal instanceof User appUser) {
                String name = appUser.getName();
                if (name != null && !name.isBlank()) return name;
                // fall back to username (may be email or login)
                return appUser.getUsername();
            }
            if (principal instanceof UserDetails userDetails) {
                return userDetails.getUsername();
            }
            if (principal instanceof String s) {
                return s;
            }
            return "system";
        } catch (Exception e) {
            return "system";
        }
    }
}
