package oneTechFold.gestionStock.auth.service;

import org.springframework.security.core.userdetails.UserDetails;

public interface JwtService {
    
    /**
     * Extrait le nom d'utilisateur depuis un token JWT
     */
    String extractUsername(String token);
    
    /**
     * Génère un token JWT pour un utilisateur
     */
    String generateToken(UserDetails userDetails);
    
    /**
     * Valide un token JWT
     */
    boolean validateToken(String token);
    
    /**
     * Vérifie si un token est valide pour un utilisateur spécifique
     */
    boolean isTokenValid(String token, org.springframework.security.core.userdetails.UserDetails userDetails);
    
    /**
     * Vérifie si un token est expiré
     */
    boolean isTokenExpired(String token);
    
    /**
     * Extrait la date d'expiration depuis un token
     */
    java.util.Date extractExpiration(String token);
}
