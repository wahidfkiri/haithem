package oneTechFold.gestionStock.auth.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import oneTechFold.gestionStock.auth.enums.Permission;

import java.util.Set;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class AuthResponse {
    private String token;
    private String refreshToken;
    @Builder.Default
    private String tokenType = "Bearer";
    private Long expiresIn; // en secondes
    private boolean firstLogin;
    private Set<String> roles;
    private Set<Permission> permissions;
}
