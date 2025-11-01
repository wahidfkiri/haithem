package oneTechFold.gestionStock.auth.service;

import oneTechFold.gestionStock.auth.entity.Role;
import oneTechFold.gestionStock.auth.entity.User;
import oneTechFold.gestionStock.auth.mapper.RoleMapper;
import oneTechFold.gestionStock.auth.repository.RoleRepository;
import oneTechFold.gestionStock.auth.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import oneTechFold.gestionStock.exception.InvalidRequestException;
import oneTechFold.gestionStock.exception.ResourceNotFoundException;
import oneTechFold.gestionStock.auth.enums.Permission;
import java.util.Set;
import oneTechFold.gestionStock.auth.dto.RoleRequest;
import oneTechFold.gestionStock.auth.dto.RoleResponse;

@Service
@RequiredArgsConstructor
@Transactional
public class RoleServiceImpl implements RoleService {
    
    private final RoleRepository roleRepository;
    private final UserRepository userRepository;
    private final RoleMapper roleMapper;
    
    @Override
    public RoleResponse createRole(RoleRequest request) {
        if (roleRepository.findByName(request.getName()).isPresent()) {
            throw new InvalidRequestException("Role with name '" + request.getName() + "' already exists");
        }
        Set<Permission> validPermissions = Set.of(Permission.values());
        if (request.getPermissions() != null && !validPermissions.containsAll(request.getPermissions())) {
            throw new InvalidRequestException("Une ou plusieurs permissions sont invalides");
        }
        Role role = roleMapper.toEntity(request);
        Role saved = roleRepository.save(role);
        return roleMapper.toResponse(saved);
    }
    
    @Override
    public Optional<Role> findByName(String name) {
        return roleRepository.findByName(name);
    }
    
    @Override
    public Optional<Role> findById(Long id) {
        return roleRepository.findById(id);
    }
    
    @Override
    public List<Role> findAllRoles() {
        return roleRepository.findAll();
    }
    
    @Override
    public Role updateRole(Long id, String name, String description) {
        Role role = roleRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Role not found with id: " + id));
        
        if (name != null && !name.equals(role.getName())) {
            if (roleRepository.findByName(name).isPresent()) {
                throw new InvalidRequestException("Role with name '" + name + "' already exists");
            }
            role.setName(name);
        }
        
        if (description != null) {
            role.setDescription(description);
        }
        
        return roleRepository.save(role);
    }
    
    @Override
    public void deleteRole(Long id) {
        Role role = roleRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Role not found with id: " + id));
        
        roleRepository.delete(role);
    }
    
    @Override
    public void assignRoleToUser(Long roleId, Long userId) {
        // Simulation d'un contrôle de permission (à remplacer par la vraie logique de sécurité)
        boolean hasPermission = false; // À remplacer par la vérification réelle du user courant
        if (!hasPermission) {
            throw new oneTechFold.gestionStock.exception.PermissionDeniedException("Vous n'avez pas la permission d'assigner un rôle à un utilisateur.");
        }
        Role role = roleRepository.findById(roleId)
            .orElseThrow(() -> new ResourceNotFoundException("Role not found with id: " + roleId));
        
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));
        
        // Ajouter la role à l'utilisateur
        user.getRoles().add(role);
        userRepository.save(user);
    }
    
    @Override
    public void removeRoleFromUser(Long roleId, Long userId) {
        Role role = roleRepository.findById(roleId)
            .orElseThrow(() -> new ResourceNotFoundException("Role not found with id: " + roleId));
        
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));
        
        // Retirer la role de l'utilisateur
        user.getRoles().remove(role);
        userRepository.save(user);
    }
    
    @Override
    public List<Role> findUserRoles(Long userId) {
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));
        return new ArrayList<>(user.getRoles());
    }
    
    @Override
    public boolean userHasRole(Long userId, String roleName) {
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));
        return user.getRoles().stream()
            .anyMatch(role -> role.getName().equals(roleName));
    }
    
    @Override
    public List<Role> findUnassignedRoles() {
        return roleRepository.findUnassignedRoles();
    }
    
    @Override
    public void assignRolesToUser(Long userId, List<Long> roleIds) {
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));
        List<Role> roles = roleRepository.findAllById(roleIds);
        user.getRoles().addAll(roles);
        userRepository.save(user);
    }
    
}
