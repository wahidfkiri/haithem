package oneTechFold.gestionStock.auth.service;

import oneTechFold.gestionStock.auth.entity.RefreshToken;
import oneTechFold.gestionStock.auth.entity.User;

import java.util.List;
import java.util.Optional;

public interface RefreshTokenService {
    
    /**
     * Crée un nouveau refresh token pour un utilisateur
     */
    RefreshToken createRefreshToken(User user);
    
    /**
     * Valide un refresh token
     */
    boolean validateRefreshToken(String token);
    
    /**
     * Trouve un refresh token par sa valeur
     */
    Optional<RefreshToken> findByToken(String token);
    
    /**
     * Trouve un refresh token par l'utilisateur
     */
    Optional<RefreshToken> findByUser(User user);
    
    /**
     * Supprime un refresh token
     */
    void deleteRefreshToken(String token);
    
    /**
     * Supprime tous les refresh tokens d'un utilisateur
     */
    void deleteAllRefreshTokensByUser(User user);
    
    /**
     * Supprime tous les refresh tokens expirés
     */
    void deleteAllExpiredRefreshTokens();
    
    /**
     * Trouve tous les refresh tokens expirés
     */
    List<RefreshToken> findAllExpiredRefreshTokens();
    
    /**
     * Vérifie si un refresh token est expiré
     */
    boolean isRefreshTokenExpired(RefreshToken refreshToken);
    
    /**
     * Génère un nouveau token de refresh
     */
    String generateRefreshToken();
    
    /**
     * Calcule la date d'expiration du refresh token
     */
    java.time.Instant calculateExpiryDate();
    
    /**
     * Nettoie les refresh tokens expirés (tâche de maintenance)
     */
    void cleanupExpiredTokens();
}
