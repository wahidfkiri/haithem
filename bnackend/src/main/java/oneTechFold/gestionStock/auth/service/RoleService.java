package oneTechFold.gestionStock.auth.service;

import oneTechFold.gestionStock.auth.dto.RoleRequest;
import oneTechFold.gestionStock.auth.dto.RoleResponse;
import oneTechFold.gestionStock.auth.entity.Role;

import java.util.List;
import java.util.Optional;

public interface RoleService {
    RoleResponse createRole(RoleRequest request);

    Optional<Role> findByName(String name);
    
    Optional<Role> findById(Long id);

    List<Role> findAllRoles();

    Role updateRole(Long id, String name, String description);

    void deleteRole(Long id);
    

    void assignRoleToUser(Long roleId, Long userId);
    

    void removeRoleFromUser(Long roleId, Long userId);

    List<Role> findUserRoles(Long userId);
    
    /**
     * Vérifie si un utilisateur a une role spécifique
     */
    boolean userHasRole(Long userId, String roleName);
    
    /**
     * Trouve les roles non assignées
     */
    List<Role> findUnassignedRoles();
    
    /**
     * Assigne une liste de roles à un utilisateur
     */
    void assignRolesToUser(Long userId, List<Long> roleIds);
    
}
