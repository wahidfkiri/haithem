package oneTechFold.gestionStock.auth.service;

import oneTechFold.gestionStock.auth.dto.AuthResponse;
import oneTechFold.gestionStock.auth.dto.LoginRequest;
import oneTechFold.gestionStock.auth.dto.RegisterRequest;
import oneTechFold.gestionStock.auth.dto.RefreshTokenRequest;
import oneTechFold.gestionStock.auth.dto.RefreshTokenResponse;
import oneTechFold.gestionStock.auth.dto.RegisterResponse;
import oneTechFold.gestionStock.auth.dto.ChangePasswordRequest;
import oneTechFold.gestionStock.auth.entity.User;
import oneTechFold.gestionStock.auth.mapper.AuthResponseMapper;
import oneTechFold.gestionStock.auth.mapper.RefreshTokenMapper;
import oneTechFold.gestionStock.auth.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Value;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import oneTechFold.gestionStock.exception.InvalidRequestException;
import oneTechFold.gestionStock.auth.repository.RoleRepository;
import oneTechFold.gestionStock.auth.entity.Role;
import java.util.HashSet;
import java.security.SecureRandom;
import oneTechFold.gestionStock.auth.dto.ForgotPasswordRequest;
import oneTechFold.gestionStock.auth.dto.ResetPasswordRequest;
import oneTechFold.gestionStock.auth.entity.PasswordResetToken;
import java.util.UUID;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.core.io.ClassPathResource;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.io.IOException;

@Service
@RequiredArgsConstructor
public class AuthServiceImpl implements AuthService {
    @Value("${app.base_url}")
    private String baseUrl;
    // In-memory store for password reset tokens (in a real application, this should be stored in a database)
    private static final Map<String, PasswordResetToken> passwordResetTokens = new ConcurrentHashMap<>();

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuthenticationManager authenticationManager;
    private final RefreshTokenService refreshTokenService;
    private final RoleRepository roleRepository;
    private final EmailService emailService;
    private final RefreshTokenMapper refreshTokenMapper;
    private final AuthResponseMapper authResponseMapper;

    private static final Logger logger = LoggerFactory.getLogger(AuthServiceImpl.class);

    @Override
    public RegisterResponse register(RegisterRequest request) {
        logger.info("Register method called with request: {}", request);
        // Vérifier si l'utilisateur existe déjà
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new InvalidRequestException("Un utilisateur avec cet email existe déjà.");
        }
        // Générer un mot de passe sécurisé si non fourni
        String generatedPassword = generateSecurePassword(12);
        // Utilisation du mapper pour convertir RegisterRequest en User
        User user = User.builder()
            .name(request.getName())
            .email(request.getEmail())
            .firstLogin(true)
            .mustChangePassword(false)
            .build();
        user.setPassword(passwordEncoder.encode(generatedPassword));
        // Attribution des rôles si fournis
        if (request.getRoles() != null && !request.getRoles().isEmpty()) {
            var roles = new HashSet<Role>(roleRepository.findByNameIn(request.getRoles()));
            if (roles.size() != request.getRoles().size()) {
                // Find which roles are invalid
                var foundRoleNames = roles.stream().map(Role::getName).collect(java.util.stream.Collectors.toSet());
                var invalidRoles = request.getRoles().stream()
                    .filter(roleName -> !foundRoleNames.contains(roleName))
                    .collect(java.util.stream.Collectors.toList());
                throw new InvalidRequestException("Les rôles suivants n'existent pas : " + invalidRoles);
            }
            user.setRoles(roles);
        }
        userRepository.save(user);
        logger.info("User registered successfully: {}", user.getEmail());
        // Envoi du mot de passe par email
        String subject = "Bienvenue - Votre compte a été créé";
        String htmlBody = createRegistrationEmailTemplate(user.getName(), generatedPassword);
        emailService.sendHtmlEmail(user.getEmail(), subject, htmlBody);
        // Retourner le RegisterResponse avec le mot de passe généré
        return RegisterResponse.builder()
                .message("Le compte est créé avec succès")
                .email(request.getEmail())
                .password(generatedPassword)
                .build();
    }

    private String generateSecurePassword(int length) {
        String chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()-_";
        SecureRandom random = new SecureRandom();
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < length; i++) {
            sb.append(chars.charAt(random.nextInt(chars.length())));
        }
        return sb.toString();
    }

    @Override
    public AuthResponse login(LoginRequest request) {
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.getEmail(), request.getPassword())
        );
        var user = userRepository.findByEmail(request.getEmail()).orElseThrow();
        if (user.isMustChangePassword() && !user.isFirstLogin()) {
            throw new InvalidRequestException("Vous devez changer votre mot de passe avant d'accéder à l'application.");
        }
        boolean isFirstLogin = user.isFirstLogin();
        if (user.isFirstLogin()) {
            user.setFirstLogin(false);
            user.setMustChangePassword(true);
            userRepository.save(user);
        }
        var jwtToken = jwtService.generateToken(user);
        var refreshToken = refreshTokenService.createRefreshToken(user);
        return authResponseMapper.toResponse(user, jwtToken, refreshToken, 3600L, isFirstLogin);
    }

    @Override
    public RefreshTokenResponse refreshToken(RefreshTokenRequest request) {
        // Valider le refresh token
        if (!refreshTokenService.validateRefreshToken(request.getRefreshToken())) {
            logger.warn("Invalid refresh token provided");
            return refreshTokenMapper.toResponse(null, "", "", 0L);
        }
        
        // Récupérer l'utilisateur associé au refresh token
        var refreshTokenOpt = refreshTokenService.findByToken(request.getRefreshToken());
        if (refreshTokenOpt.isEmpty()) {
            logger.warn("Refresh token not found");
            return refreshTokenMapper.toResponse(null, "", "", 0L);
        }
        
        var refreshToken = refreshTokenOpt.get();
        var user = refreshToken.getUser();
        
        // Générer un nouveau JWT token
        var newJwtToken = jwtService.generateToken(user);
        
        // Supprimer l'ancien refresh token et en créer un nouveau
        refreshTokenService.deleteRefreshToken(request.getRefreshToken());
        var newRefreshToken = refreshTokenService.createRefreshToken(user);
        
        logger.info("Token refreshed successfully for user: {}", user.getEmail());
        
        return refreshTokenMapper.toResponse(user, newJwtToken, newRefreshToken.getToken(), 3600L);
    }

    @Override
    public void logout(String token) {
        // Extraire l'email du token JWT
        try {
            String email = jwtService.extractUsername(token);
            var user = userRepository.findByEmail(email);
            
            if (user.isPresent()) {
                // Supprimer tous les refresh tokens de l'utilisateur
                refreshTokenService.deleteAllRefreshTokensByUser(user.get());
                logger.info("User logged out and all refresh tokens deleted for: {}", email);
            }
        } catch (Exception e) {
            logger.warn("Could not extract user from token during logout: {}", e.getMessage());
        }
        logger.info("User logged out with token: {}", token);
    }

    @Override
    public boolean validateToken(String token) {
        return jwtService.validateToken(token);
    }

    @Override
    public void changePassword(ChangePasswordRequest request) {
        var user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() -> new InvalidRequestException("Utilisateur non trouvé avec cet email."));
        if (!passwordEncoder.matches(request.getOldPassword(), user.getPassword())) {
            throw new InvalidRequestException("Ancien mot de passe incorrect.");
        }
        if (!request.getNewPassword().equals(request.getConfirmPassword())) {
            throw new InvalidRequestException("Le nouveau mot de passe et la confirmation ne correspondent pas.");
        }
        user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        user.setMustChangePassword(false);
        userRepository.save(user);
    }
    private String createRegistrationEmailTemplate(String name, String password) {
        try {
            // Load the HTML template from the file
            ClassPathResource resource = new ClassPathResource("templates/registration-email.html");
            String htmlTemplate = new String(Files.readAllBytes(Paths.get(resource.getURI())));
            
            // Replace placeholders with actual values
            return htmlTemplate
                    .replace("{{name}}", name)
                    .replace("{{password}}", password);
        } catch (IOException e) {
            // If there's an error loading the template, fall back to a simple text email
            return "Bonjour " + name + ",\n\n" +
                   "Votre compte a été créé avec succès.\n" +
                   "Voici votre mot de passe temporaire : " + password + "\n\n" +
                   "Merci de le changer lors de votre première connexion.\n\n" +
                   "Ceci est un email automatique, veuillez ne pas y répondre.";
        }
    }
    
    @Override
    public void forgotPassword(ForgotPasswordRequest request) {
        var user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() -> new InvalidRequestException("Utilisateur non trouvé avec cet email."));
        
        // Generate a password reset token
        String token = UUID.randomUUID().toString();
        LocalDateTime expiryDate = LocalDateTime.now().plusHours(24); // Token valid for 24 hours
        
        // Store the token (in a real application, this should be stored in a database)
        passwordResetTokens.put(token, new PasswordResetToken(token, user.getEmail(), expiryDate));
        
        // Send the password reset email
        String subject = "Réinitialisation de votre mot de passe";
        String htmlBody = createPasswordResetEmailTemplate(user.getName(), token);
        emailService.sendHtmlEmail(user.getEmail(), subject, htmlBody);
    }
    
    @Override
    public void resetPassword(ResetPasswordRequest request) {
        // Validate the token
        PasswordResetToken resetToken = passwordResetTokens.get(request.getToken());
        if (resetToken == null) {
            throw new InvalidRequestException("Token de réinitialisation invalide.");
        }
        
        if (resetToken.isExpired()) {
            passwordResetTokens.remove(request.getToken());
            throw new InvalidRequestException("Token de réinitialisation expiré.");
        }
        
        // Check if passwords match
        if (!request.getNewPassword().equals(request.getConfirmPassword())) {
            throw new InvalidRequestException("Le nouveau mot de passe et la confirmation ne correspondent pas.");
        }
        
        // Get the user
        var user = userRepository.findByEmail(resetToken.getEmail())
                .orElseThrow(() -> new InvalidRequestException("Utilisateur non trouvé."));
        
        // Update the password
        user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        user.setMustChangePassword(false);
        userRepository.save(user);
        
        // Remove the token
        passwordResetTokens.remove(request.getToken());
    }
    
    private String createPasswordResetEmailTemplate(String name, String token) {
        String resetUrl = baseUrl + token;
        
        try {
            // Load the HTML template from the file
            ClassPathResource resource = new ClassPathResource("templates/password-reset-email.html");
            String htmlTemplate = new String(Files.readAllBytes(Paths.get(resource.getURI())));
            
            // Replace placeholders with actual values
            return htmlTemplate
                    .replace("{{name}}", name)
                    .replace("{{resetUrl}}", resetUrl);
        } catch (IOException e) {
            // If there's an error loading the template, fall back to a simple text email
            return "Bonjour " + name + ",\n\n" +
                   "Vous avez demandé la réinitialisation de votre mot de passe.\n" +
                   "Veuillez cliquer sur le lien suivant pour définir un nouveau mot de passe :\n" +
                   resetUrl + "\n\n" +
                   "Ce lien sera valide pendant 24 heures.\n\n" +
                   "Si vous n'avez pas demandé cette réinitialisation, vous pouvez ignorer cet email.\n\n" +
                   "Ceci est un email automatique, veuillez ne pas y répondre.";
        }
    }
}
