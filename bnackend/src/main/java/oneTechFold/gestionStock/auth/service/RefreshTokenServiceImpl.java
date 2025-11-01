package oneTechFold.gestionStock.auth.service;

import oneTechFold.gestionStock.auth.entity.RefreshToken;
import oneTechFold.gestionStock.auth.entity.User;
import oneTechFold.gestionStock.auth.repository.RefreshTokenRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Transactional
@Slf4j
public class RefreshTokenServiceImpl implements RefreshTokenService {

    private final RefreshTokenRepository refreshTokenRepository;
    
    @Value("${app.jwt.refresh-token.expiration:604800}") // 7 jours par défaut
    private long refreshTokenExpirationMs;
    
    @Value("${app.jwt.refresh-token.max-per-user:5}") // 5 tokens max par utilisateur
    private int maxRefreshTokensPerUser;
    
    private static final String REFRESH_TOKEN_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    private static final int REFRESH_TOKEN_LENGTH = 64;
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    @Override
    public RefreshToken createRefreshToken(User user) {
        // Supprimer le refresh token existant pour cet utilisateur (OneToOne)
        refreshTokenRepository.findByUser(user).ifPresent(refreshTokenRepository::delete);
        // Supprimer les tokens expirés de l'utilisateur
        List<RefreshToken> expiredTokens = refreshTokenRepository.findAllExpired(Instant.now());
        expiredTokens.stream()
            .filter(token -> token.getUser().equals(user))
            .forEach(token -> refreshTokenRepository.delete(token));
        // Si l'utilisateur a déjà le nombre max de tokens, on supprime tout
        if (refreshTokenRepository.countByUser(user) >= maxRefreshTokensPerUser) {
            refreshTokenRepository.deleteAllByUser(user);
        }
        // Créer un nouveau refresh token
        RefreshToken refreshToken = RefreshToken.builder()
            .token(generateRefreshToken())
            .user(user)
            .expiryDate(calculateExpiryDate())
            .build();
        RefreshToken savedToken = refreshTokenRepository.save(refreshToken);
        log.info("Created refresh token for user: {}", user.getEmail());
        return savedToken;
    }

    @Override
    public boolean validateRefreshToken(String token) {
        if (token == null || token.trim().isEmpty()) {
            return false;
        }
        
        Optional<RefreshToken> refreshTokenOpt = refreshTokenRepository.findByToken(token);
        if (refreshTokenOpt.isEmpty()) {
            log.warn("Refresh token not found: {}", token);
            return false;
        }
        
        RefreshToken refreshToken = refreshTokenOpt.get();
        
        // Vérifier si le token est expiré
        if (isRefreshTokenExpired(refreshToken)) {
            log.warn("Refresh token expired for user: {}", refreshToken.getUser().getEmail());
            refreshTokenRepository.delete(refreshToken);
            return false;
        }
        
        // Vérifier si l'utilisateur est toujours actif
        if (!refreshToken.getUser().isEnabled()) {
            log.warn("User account disabled for refresh token: {}", refreshToken.getUser().getEmail());
            refreshTokenRepository.delete(refreshToken);
            return false;
        }
        
        log.debug("Refresh token validated successfully for user: {}", refreshToken.getUser().getEmail());
        return true;
    }

    @Override
    public Optional<RefreshToken> findByToken(String token) {
        return refreshTokenRepository.findByToken(token);
    }

    @Override
    public Optional<RefreshToken> findByUser(User user) {
        return refreshTokenRepository.findByUser(user);
    }

    @Override
    public void deleteRefreshToken(String token) {
        Optional<RefreshToken> refreshTokenOpt = refreshTokenRepository.findByToken(token);
        if (refreshTokenOpt.isPresent()) {
            RefreshToken refreshToken = refreshTokenOpt.get();
            refreshTokenRepository.delete(refreshToken);
            log.info("Deleted refresh token for user: {}", refreshToken.getUser().getEmail());
        }
    }

    @Override
    public void deleteAllRefreshTokensByUser(User user) {
        refreshTokenRepository.deleteAllByUser(user);
        log.info("Deleted all refresh tokens for user: {}", user.getEmail());
    }

    @Override
    public void deleteAllExpiredRefreshTokens() {
        Instant now = Instant.now();
        List<RefreshToken> expiredTokens = refreshTokenRepository.findAllExpired(now);
        
        if (!expiredTokens.isEmpty()) {
            refreshTokenRepository.deleteAllExpired(now);
            log.info("Deleted {} expired refresh tokens", expiredTokens.size());
        }
    }

    @Override
    public List<RefreshToken> findAllExpiredRefreshTokens() {
        return refreshTokenRepository.findAllExpired(Instant.now());
    }

    @Override
    public boolean isRefreshTokenExpired(RefreshToken refreshToken) {
        return refreshToken.getExpiryDate().isBefore(Instant.now());
    }

    @Override
    public String generateRefreshToken() {
        StringBuilder token = new StringBuilder(REFRESH_TOKEN_LENGTH);
        for (int i = 0; i < REFRESH_TOKEN_LENGTH; i++) {
            token.append(REFRESH_TOKEN_CHARS.charAt(SECURE_RANDOM.nextInt(REFRESH_TOKEN_CHARS.length())));
        }
        return token.toString();
    }

    @Override
    public Instant calculateExpiryDate() {
        return Instant.now().plusSeconds(refreshTokenExpirationMs);
    }

    @Override
    @Scheduled(fixedRate = 3600000) // Exécuter toutes les heures
    public void cleanupExpiredTokens() {
        try {
            deleteAllExpiredRefreshTokens();
            log.debug("Scheduled cleanup of expired refresh tokens completed");
        } catch (Exception e) {
            log.error("Error during scheduled cleanup of expired refresh tokens", e);
        }
    }
}
