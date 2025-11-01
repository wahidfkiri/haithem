package oneTechFold.gestionStock.auth.repository;

import oneTechFold.gestionStock.auth.entity.RefreshToken;
import oneTechFold.gestionStock.auth.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

@Repository
public interface RefreshTokenRepository extends JpaRepository<RefreshToken, Long> {
    
    /**
     * Trouve un refresh token par sa valeur
     */
    Optional<RefreshToken> findByToken(String token);
    
    /**
     * Trouve un refresh token par l'utilisateur
     */
    Optional<RefreshToken> findByUser(User user);
    
    /**
     * Trouve un refresh token par l'ID de l'utilisateur
     */
    Optional<RefreshToken> findByUserId(Long userId);
    
    /**
     * Trouve tous les refresh tokens expirés
     */
    @Query("SELECT rt FROM RefreshToken rt WHERE rt.expiryDate < :currentTime")
    List<RefreshToken> findAllExpired(@Param("currentTime") Instant currentTime);
    
    /**
     * Trouve tous les refresh tokens d'un utilisateur
     */
    List<RefreshToken> findAllByUser(User user);
    
    /**
     * Supprime tous les refresh tokens d'un utilisateur
     */
    @Modifying
    @Query("DELETE FROM RefreshToken rt WHERE rt.user = :user")
    void deleteAllByUser(@Param("user") User user);
    
    /**
     * Supprime tous les refresh tokens expirés
     */
    @Modifying
    @Query("DELETE FROM RefreshToken rt WHERE rt.expiryDate < :currentTime")
    void deleteAllExpired(@Param("currentTime") Instant currentTime);
    
    /**
     * Vérifie si un refresh token existe pour un utilisateur
     */
    boolean existsByUser(User user);
    
    /**
     * Compte le nombre de refresh tokens actifs pour un utilisateur
     */
    long countByUser(User user);
}
