package oneTechFold.gestionStock.management.repository;

import oneTechFold.gestionStock.management.entity.Rack;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface RackRepository extends BaseRepository<Rack, Long> {
    
    // ===== MÉTHODES DE RECHERCHE ESSENTIELLES =====
    
    @Query("SELECT r FROM Rack r WHERE r.name = :name AND r.tank.id = :tankId AND (r.isDeleted = false OR r.isDeleted IS NULL)")
    Optional<Rack> findByNameAndTankId(@Param("name") String name, @Param("tankId") Long tankId);
    
    @Query("SELECT r FROM Rack r WHERE (r.name LIKE %:keyword% OR r.description LIKE %:keyword%) AND (r.isDeleted = false OR r.isDeleted IS NULL)")
    List<Rack> searchByKeyword(@Param("keyword") String keyword);
    
    @Query("SELECT r FROM Rack r WHERE r.tank.id = :tankId AND (r.isDeleted = false OR r.isDeleted IS NULL)")
    List<Rack> findByTankId(@Param("tankId") Long tankId);
    
    // ===== MÉTHODES DE STATISTIQUES =====
    
    @Query("SELECT COUNT(r) FROM Rack r WHERE r.tank.id = :tankId AND (r.isDeleted = false OR r.isDeleted IS NULL)")
    long countByTankId(@Param("tankId") Long tankId);
}
