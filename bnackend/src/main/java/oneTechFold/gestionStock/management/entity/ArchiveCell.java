package oneTechFold.gestionStock.management.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "archive_cells")
@Data
@EqualsAndHashCode(callSuper = true)
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ArchiveCell extends BaseEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Float tauxDeViabilite;
    @ManyToOne
    @JoinColumn(name = "cell_id", referencedColumnName = "id", nullable = false)
    private Cell cell;

    @ManyToOne
    @JoinColumn(name = "cell_detail_id", referencedColumnName = "id", nullable = false)
    private CellDetail cellDetail;

}
