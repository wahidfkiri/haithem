package oneTechFold.gestionStock.auth.service;

import oneTechFold.gestionStock.auth.dto.AuthResponse;
import oneTechFold.gestionStock.auth.dto.LoginRequest;
import oneTechFold.gestionStock.auth.dto.RegisterRequest;
import oneTechFold.gestionStock.auth.dto.RefreshTokenRequest;
import oneTechFold.gestionStock.auth.dto.RefreshTokenResponse;
import oneTechFold.gestionStock.auth.dto.RegisterResponse;
import oneTechFold.gestionStock.auth.dto.ChangePasswordRequest;
import oneTechFold.gestionStock.auth.dto.ForgotPasswordRequest;
import oneTechFold.gestionStock.auth.dto.ResetPasswordRequest;

public interface AuthService {
        
    RegisterResponse register(RegisterRequest request);

    AuthResponse login(LoginRequest request);

    RefreshTokenResponse refreshToken(RefreshTokenRequest request);

    void logout(String token);

    boolean validateToken(String token);

    void changePassword(ChangePasswordRequest request);
    
    void forgotPassword(ForgotPasswordRequest request);
    
    void resetPassword(ResetPasswordRequest request);
}
