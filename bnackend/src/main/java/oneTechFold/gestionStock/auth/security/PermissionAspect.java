package oneTechFold.gestionStock.auth.security;

import oneTechFold.gestionStock.auth.enums.Permission;
import oneTechFold.gestionStock.exception.PermissionDeniedException;
import oneTechFold.gestionStock.auth.service.UserService;
import lombok.RequiredArgsConstructor;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.annotation.Before;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Component;

@Aspect
@Component
@RequiredArgsConstructor
public class PermissionAspect {
    
    private final UserService userService;
    
    @Before("@annotation(requirePermission)")
    public void checkPermission(RequirePermission requirePermission) {
        // Get the currently authenticated user
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new PermissionDeniedException("Authentication required");
        }
        
        // Get the user details
        Object principal = authentication.getPrincipal();
        if (!(principal instanceof UserDetails)) {
            throw new PermissionDeniedException("Invalid user details");
        }
        
        UserDetails userDetails = (UserDetails) principal;
        
        // Extract user email from UserDetails (since getUsername() returns email in our implementation)
        String userEmail = userDetails.getUsername();
        
        // Find user by email to get user ID
        var userDto = userService.findByEmail(userEmail);
        if (userDto.isEmpty()) {
            throw new PermissionDeniedException("User not found");
        }
        
        Long userId = userDto.get().getId();
        Permission requiredPermission = requirePermission.value();
        
        // Check if user has the required permission
        if (!userService.userHasPermission(userId, requiredPermission)) {
            throw new PermissionDeniedException("Insufficient permissions: " + requiredPermission.name());
        }
    }
}