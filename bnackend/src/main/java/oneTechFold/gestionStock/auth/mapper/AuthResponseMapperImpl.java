package oneTechFold.gestionStock.auth.mapper;

import oneTechFold.gestionStock.auth.dto.AuthResponse;
import oneTechFold.gestionStock.auth.entity.User;
import oneTechFold.gestionStock.auth.entity.Role;
import oneTechFold.gestionStock.auth.entity.RefreshToken;
import oneTechFold.gestionStock.auth.enums.Permission;
import org.springframework.stereotype.Component;

import java.util.Set;
import java.util.stream.Collectors;

@Component
public class AuthResponseMapperImpl implements AuthResponseMapper {
    
    @Override
    public AuthResponse toResponse(User user, String token, RefreshToken refreshToken, Long expiresIn, boolean firstLogin) {
        return AuthResponse.builder()
                .token(token)
                .refreshToken(refreshToken.getToken())
                .tokenType("Bearer")
                .expiresIn(expiresIn)
                .firstLogin(firstLogin)
                .roles(extractRoleNames(user))
                .permissions(extractPermissions(user))
                .build();
    }
    
    @Override
    public AuthResponse toResponse(User user, String token, String refreshToken, Long expiresIn, boolean firstLogin) {
        return AuthResponse.builder()
                .token(token)
                .refreshToken(refreshToken)
                .tokenType("Bearer")
                .expiresIn(expiresIn)
                .firstLogin(firstLogin)
                .roles(extractRoleNames(user))
                .permissions(extractPermissions(user))
                .build();
    }
    
    @Override
    public Set<String> extractRoleNames(User user) {
        if (user.getRoles() == null) {
            return Set.of();
        }
        return user.getRoles().stream()
                .map(Role::getName)
                .collect(Collectors.toSet());
    }
    
    @Override
    public Set<Permission> extractPermissions(User user) {
        if (user.getRoles() == null) {
            return Set.of();
        }
        return user.getRoles().stream()
                .flatMap(role -> role.getPermissions().stream())
                .collect(Collectors.toSet());
    }
}
