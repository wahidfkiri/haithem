package oneTechFold.gestionStock.auth.service;

import oneTechFold.gestionStock.auth.dto.UserDto;
import oneTechFold.gestionStock.auth.enums.Permission;
import java.util.List;
import java.util.Optional;

public interface UserService {
    Optional<UserDto> findById(Long id);
    Optional<UserDto> findByEmail(String email);
    List<UserDto> findAllUsers();
    UserDto updateUser(Long id, UserDto userDto);
    void deleteUser(Long id);
    void changePassword(Long userId, String oldPassword, String newPassword);
    void toggleUserStatus(Long userId);
    boolean emailExists(String email);
    
    /**
     * Vérifie si un utilisateur a une permission spécifique
     */
    boolean userHasPermission(Long userId, Permission permission);
}
