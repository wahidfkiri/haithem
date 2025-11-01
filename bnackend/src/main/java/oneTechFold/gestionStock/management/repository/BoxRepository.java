package oneTechFold.gestionStock.management.repository;

import oneTechFold.gestionStock.management.entity.Box;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface BoxRepository extends BaseRepository<Box, Long> {
    
    // ===== MÉTHODES DE RECHERCHE ESSENTIELLES =====
    
    @Query("SELECT b FROM Box b WHERE b.name = :name AND b.rack.id = :rackId AND (b.isDeleted = false OR b.isDeleted IS NULL)")
    Optional<Box> findByNameAndRackId(@Param("name") String name, @Param("rackId") Long rackId);
    
    @Query("SELECT b FROM Box b WHERE b.rack.id = :rackId AND (b.isDeleted = false OR b.isDeleted IS NULL)")
    List<Box> findByRackId(@Param("rackId") Long rackId);
    
    @Query("SELECT b FROM Box b WHERE b.rack.tank.id = :tankId AND (b.isDeleted = false OR b.isDeleted IS NULL)")
    List<Box> findByTankId(@Param("tankId") Long tankId);
    
    // ===== MÉTHODES DE STATISTIQUES =====
    
    @Query("SELECT COUNT(b) FROM Box b WHERE b.rack.id = :rackId AND (b.isDeleted = false OR b.isDeleted IS NULL)")
    long countByRackId(@Param("rackId") Long rackId);
    
    @Query("SELECT COUNT(b) FROM Box b WHERE b.rack.tank.id = :tankId AND (b.isDeleted = false OR b.isDeleted IS NULL)")
    long countByTankId(@Param("tankId") Long tankId);
}
