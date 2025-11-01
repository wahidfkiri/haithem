package oneTechFold.gestionStock.auth.mapper;

import oneTechFold.gestionStock.auth.dto.RefreshTokenResponse;
import oneTechFold.gestionStock.auth.entity.RefreshToken;
import oneTechFold.gestionStock.auth.entity.User;

public interface RefreshTokenMapper {
    
    /**
     * Crée une réponse de refresh token à partir d'un refresh token et d'un utilisateur
     */
    RefreshTokenResponse toResponse(RefreshToken refreshToken, User user, String accessToken, Long expiresIn);
    
    /**
     * Crée une réponse de refresh token à partir d'un utilisateur et d'un nouveau token
     */
    RefreshTokenResponse toResponse(User user, String accessToken, String refreshToken, Long expiresIn);
}
