package oneTechFold.gestionStock.auth.controller;

import oneTechFold.gestionStock.auth.dto.AuthResponse;
import oneTechFold.gestionStock.auth.dto.LoginRequest;
import oneTechFold.gestionStock.auth.dto.RegisterRequest;
import oneTechFold.gestionStock.auth.dto.RefreshTokenRequest;
import oneTechFold.gestionStock.auth.dto.RefreshTokenResponse;
import oneTechFold.gestionStock.auth.dto.RegisterResponse;
import oneTechFold.gestionStock.auth.dto.ChangePasswordRequest;
import oneTechFold.gestionStock.auth.dto.ForgotPasswordRequest;
import oneTechFold.gestionStock.auth.dto.ResetPasswordRequest;
import oneTechFold.gestionStock.auth.service.AuthService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
@Validated
public class AuthController {
    private final AuthService service;

    @PostMapping("/register")

    public ResponseEntity<RegisterResponse> register(
            @Valid @RequestBody RegisterRequest request
    ) {
        return ResponseEntity.ok(service.register(request));
    }
    
    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(
            @RequestBody LoginRequest request
    ) {
        return ResponseEntity.ok(service.login(request));
    }
    
    @PostMapping("/refresh")
    public ResponseEntity<RefreshTokenResponse> refreshToken(
            @Valid @RequestBody RefreshTokenRequest request
    ) {
        return ResponseEntity.ok(service.refreshToken(request));
    }
    
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
            @RequestHeader("Authorization") String authorizationHeader
    ) {
        // Extraire le token du header Authorization (Bearer <token>)
        String token = authorizationHeader.replace("Bearer ", "");
        service.logout(token);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/change-password")
        public ResponseEntity<Void> changePassword(@RequestBody ChangePasswordRequest request) {
        service.changePassword(request);
        return ResponseEntity.ok().build();
    }
    
    @PostMapping("/forgot-password")
    public ResponseEntity<Void> forgotPassword(@RequestBody ForgotPasswordRequest request) {
        service.forgotPassword(request);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/reset-password")
    public ResponseEntity<Void> showResetPasswordForm(@RequestParam("token") String token) {
        return ResponseEntity.status(302)
                .header("Location", "/reset-password.html?token=" + token)
                .build();
    }
    
    @PostMapping("/reset-password")
    public ResponseEntity<Void> resetPassword(@RequestBody ResetPasswordRequest request) {
        service.resetPassword(request);
        return ResponseEntity.ok().build();
    }
    
}
