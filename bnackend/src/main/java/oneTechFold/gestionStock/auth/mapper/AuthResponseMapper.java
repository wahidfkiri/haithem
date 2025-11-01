package oneTechFold.gestionStock.auth.mapper;

import oneTechFold.gestionStock.auth.dto.AuthResponse;
import oneTechFold.gestionStock.auth.entity.User;
import oneTechFold.gestionStock.auth.entity.RefreshToken;
import oneTechFold.gestionStock.auth.enums.Permission;

import java.util.Set;

public interface AuthResponseMapper {
    
    /**
     * Crée une réponse d'authentification à partir d'un utilisateur et de ses tokens
     */
    AuthResponse toResponse(User user, String token, RefreshToken refreshToken, Long expiresIn, boolean firstLogin);
    
    /**
     * Crée une réponse d'authentification à partir d'un utilisateur et de ses tokens (sans RefreshToken)
     */
    AuthResponse toResponse(User user, String token, String refreshToken, Long expiresIn, boolean firstLogin);
    
    /**
     * Extrait les noms des rôles d'un utilisateur
     */
    Set<String> extractRoleNames(User user);
    
    /**
     * Extrait toutes les permissions d'un utilisateur (depuis ses rôles)
     */
    Set<Permission> extractPermissions(User user);
}
