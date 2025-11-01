package oneTechFold.gestionStock.management.repository;

import oneTechFold.gestionStock.management.entity.CellType;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface CellTypeRepository extends BaseRepository<CellType, Long> {
    
    // ===== MÉTHODES DE RECHERCHE ESSENTIELLES =====
    
    @Query("SELECT ct FROM CellType ct WHERE ct.name = :name AND (ct.isDeleted = false OR ct.isDeleted IS NULL)")
    Optional<CellType> findByName(@Param("name") String name);

    @Query("SELECT CASE WHEN COUNT(ct) > 0 THEN true ELSE false END FROM CellType ct WHERE ct.name = :name AND (ct.isDeleted = false OR ct.isDeleted IS NULL)")
    boolean existsByName(@Param("name") String name);
}
