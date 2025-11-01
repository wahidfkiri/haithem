package oneTechFold.gestionStock.management.repository;

import oneTechFold.gestionStock.management.entity.ArchiveCell;
import org.springframework.stereotype.Repository;

@Repository
public interface ArchiveCellRepository extends BaseRepository<ArchiveCell, Long> {
     ArchiveCell findByCellIdAndCellDetailId(Long cellId, Long cellDetailId);
}
