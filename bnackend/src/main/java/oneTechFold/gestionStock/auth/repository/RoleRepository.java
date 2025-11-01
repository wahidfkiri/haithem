package oneTechFold.gestionStock.auth.repository;

import oneTechFold.gestionStock.auth.entity.Role;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface RoleRepository extends JpaRepository<Role, Long> {
    
    /**
     * Trouve une role par son nom
     */
    Optional<Role> findByName(String name);
    
    /**
     * Trouve toutes les roles par nom (pour la recherche multiple)
     */
    List<Role> findByNameIn(List<String> names);
    
    /**
     * Trouve les roles qui contiennent le nom spécifié
     */
    List<Role> findByNameContainingIgnoreCase(String name);
    
    /**
     * Trouve les roles par description
     */
    List<Role> findByDescriptionContainingIgnoreCase(String description);
    
    /**
     * Trouve les roles qui ne sont assignées à aucun utilisateur
     */
    @Query(value = "SELECT p.* FROM roles p WHERE p.id NOT IN (SELECT DISTINCT up.role_id FROM user_roles up)", nativeQuery = true)
    List<Role> findUnassignedRoles();
    
    /**
     * Compte le nombre d'utilisateurs pour chaque role
     */
    @Query(value = "SELECT p.name, COUNT(up.user_id) FROM roles p LEFT JOIN user_roles up ON p.id = up.role_id GROUP BY p.id, p.name", nativeQuery = true)
    List<Object[]> countUsersByRole();
    
    /**
     * Trouve les roles par pattern de nom
     */
    @Query("SELECT p FROM Role p WHERE p.name LIKE %:pattern%")
    List<Role> findByNamePattern(@Param("pattern") String pattern);
}
