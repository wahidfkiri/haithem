package oneTechFold.gestionStock.management.repository;

import oneTechFold.gestionStock.management.entity.CellDetail;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface CellDetailRepository extends BaseRepository<CellDetail, Long> {
    
    // ===== MÉTHODES DE RECHERCHE ESSENTIELLES =====
    
    @Query("SELECT cd FROM CellDetail cd WHERE cd.dateFrozen BETWEEN :startDate AND :endDate AND (cd.isDeleted = false OR cd.isDeleted IS NULL)")
    List<CellDetail> findByDateFrozenBetween(@Param("startDate") LocalDate startDate, @Param("endDate") LocalDate endDate);
    
    @Query("SELECT cd FROM CellDetail cd WHERE cd.expiryDate < :date AND (cd.isDeleted = false OR cd.isDeleted IS NULL)")
    List<CellDetail> findExpiredBefore(@Param("date") LocalDate date);
    
    @Query("SELECT cd FROM CellDetail cd WHERE (cd.motCle LIKE %:keyword%) AND (cd.isDeleted = false OR cd.isDeleted IS NULL)")
    List<CellDetail> searchByKeyword(@Param("keyword") String keyword);
    
    
    // ===== MÉTHODES DE STATISTIQUES =====
    
    @Query("SELECT COUNT(cd) FROM CellDetail cd WHERE cd.expiryDate < :date AND (cd.isDeleted = false OR cd.isDeleted IS NULL)")
    long countExpiredBefore(@Param("date") LocalDate date);
    
    @Query("SELECT cd FROM CellDetail cd WHERE cd.identifiant = :identifiant AND (cd.isDeleted = false OR cd.isDeleted IS NULL)")
    Optional<CellDetail> findByIdentifiant(@Param("identifiant") String identifiant);

    @Query("select cd FROM CellDetail cd WHERE cd.id = :id")
    Optional<CellDetail> findOneById(Long id);
}
