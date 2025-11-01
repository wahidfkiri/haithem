package oneTechFold.gestionStock.management.repository;

import oneTechFold.gestionStock.management.entity.Tank;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface TankRepository extends BaseRepository<Tank, Long> {

    @Query(
            value = "SELECT t FROM Tank t WHERE t.isDeleted = false OR t.isDeleted IS NULL",
            countQuery = "SELECT COUNT(t) FROM Tank t WHERE t.isDeleted = false OR t.isDeleted IS NULL"
    )
    Page<Tank> findAll(Pageable pageable);
}
