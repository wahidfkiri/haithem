package oneTechFold.gestionStock.management.repository;

import oneTechFold.gestionStock.management.entity.Cell;
import oneTechFold.gestionStock.management.enums.CellState;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CellRepository extends BaseRepository<Cell, Long> {
    
    // ===== MÉTHODES DE RECHERCHE ESSENTIELLES =====
    
    @Query("SELECT c FROM Cell c WHERE c.box.id = :boxId AND (c.isDeleted = false OR c.isDeleted IS NULL)")
    List<Cell> findByBoxId(@Param("boxId") Long boxId);
    
    @Query("SELECT c FROM Cell c WHERE c.box.rack.id = :rackId AND (c.isDeleted = false OR c.isDeleted IS NULL)")
    List<Cell> findByRackId(@Param("rackId") Long rackId);
    
    @Query("SELECT c FROM Cell c WHERE c.state = :state AND (c.isDeleted = false OR c.isDeleted IS NULL)")
    List<Cell> findByState(@Param("state") CellState state);
    
    @Query("SELECT c FROM Cell c WHERE c.row = :row AND c.col = :col AND c.box.id = :boxId AND (c.isDeleted = false OR c.isDeleted IS NULL)")
    Optional<Cell> findByRowAndColAndBoxId(@Param("row") Integer row, @Param("col") Integer col, @Param("boxId") Long boxId);
    
    @Query("SELECT c FROM Cell c WHERE c.row = :row AND c.col = :col AND (c.isDeleted = false OR c.isDeleted IS NULL)")
    Optional<Cell> findByRowAndCol(@Param("row") Integer row, @Param("col") Integer col);
    
    // ===== MÉTHODES DE STATISTIQUES =====
    
    @Query("SELECT COUNT(c) FROM Cell c WHERE c.box.id = :boxId AND (c.isDeleted = false OR c.isDeleted IS NULL)")
    long countByBoxId(@Param("boxId") Long boxId);

    @Query("SELECT COUNT(c) FROM Cell c WHERE c.box.rack.id = :rackId AND (c.isDeleted = false OR c.isDeleted IS NULL)")
    long countByRackId(@Param("rackId") Long rackId);
    
    @Query("SELECT COUNT(c) FROM Cell c WHERE c.box.rack.tank.id = :tankId AND (c.isDeleted = false OR c.isDeleted IS NULL)")
    long countBytankId(@Param("tankId") Long tankId);

    @Query("SELECT COUNT(c) FROM Cell c WHERE c.state = :state AND (c.isDeleted = false OR c.isDeleted IS NULL)")
    long countByState(@Param("state") CellState state);
    
    @Query("SELECT c FROM Cell c WHERE c.cellDetail.id = :cellDetailId AND (c.isDeleted = false OR c.isDeleted IS NULL)")
    List<Cell> findByCellDetailsId(@Param("cellDetailId") Long cellDetailId);
    
    @Query("SELECT COUNT(c) FROM Cell c WHERE c.cellDetail.id = :cellDetailId AND (c.isDeleted = false OR c.isDeleted IS NULL)")
    long countByCellDetailsId(@Param("cellDetailId") Long cellDetailId);
}
