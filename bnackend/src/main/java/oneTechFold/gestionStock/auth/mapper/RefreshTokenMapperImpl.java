package oneTechFold.gestionStock.auth.mapper;

import oneTechFold.gestionStock.auth.dto.RefreshTokenResponse;
import oneTechFold.gestionStock.auth.entity.RefreshToken;
import oneTechFold.gestionStock.auth.entity.User;
import org.springframework.stereotype.Component;

@Component
public class RefreshTokenMapperImpl implements RefreshTokenMapper {
    
    @Override
    public RefreshTokenResponse toResponse(RefreshToken refreshToken, User user, String accessToken, Long expiresIn) {
        return RefreshTokenResponse.builder()
                .accessToken(accessToken)
                .refreshToken(refreshToken.getToken())
                .tokenType("Bearer")
                .expiresIn(expiresIn)
                .build();
    }
    
    @Override
    public RefreshTokenResponse toResponse(User user, String accessToken, String refreshToken, Long expiresIn) {
        return RefreshTokenResponse.builder()
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .tokenType("Bearer")
                .expiresIn(expiresIn)
                .build();
    }
}
