package oneTechFold.gestionStock.config;

import oneTechFold.gestionStock.auth.entity.Role;
import oneTechFold.gestionStock.auth.entity.User;
import oneTechFold.gestionStock.auth.enums.Permission;
import oneTechFold.gestionStock.auth.repository.RoleRepository;
import oneTechFold.gestionStock.auth.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.HashSet;
import java.util.Set;

@Component
@Profile({"prod", "dev"})
public class InitialAdminSetup implements CommandLineRunner {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;

    private final String superAdminEmail;
    private final String superAdminPassword;

    public InitialAdminSetup(UserRepository userRepository,
                             RoleRepository roleRepository,
                             PasswordEncoder passwordEncoder,
                             @Value("${superadmin.email:superadmin@example.com}") String superAdminEmail,
                             @Value("${superadmin.password:adminpassword}") String superAdminPassword) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.passwordEncoder = passwordEncoder;
        this.superAdminEmail = superAdminEmail;
        this.superAdminPassword = superAdminPassword;
    }

    @Override
    public void run(String... args) throws Exception {
        if (userRepository.findByEmail(superAdminEmail).isEmpty()) {
            // Create SUPER_ADMIN role if it doesn't exist
            Role superAdminRole = roleRepository.findByName("SUPER_ADMIN")
                    .orElseGet(() -> {
                        Role newRole = new Role();
                        newRole.setName("SUPER_ADMIN");
                        Set<Permission> permissions = new HashSet<>();
                        // Add all permissions for SUPER_ADMIN
                        for (Permission p : Permission.values()) {
                            permissions.add(p);
                        }
                        newRole.setPermissions(permissions);
                        return roleRepository.save(newRole);
                    });

            User superAdmin = new User();
            superAdmin.setName("Super Admin");
            superAdmin.setEmail(superAdminEmail);
            superAdmin.setPassword(passwordEncoder.encode(superAdminPassword)); // Change to a strong password in production
            superAdmin.setRoles(Set.of(superAdminRole));
            userRepository.save(superAdmin);
            System.out.println("Super Admin user created.");
        }
    }
}