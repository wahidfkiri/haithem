package oneTechFold.gestionStock.management.dto.CellDTO;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import oneTechFold.gestionStock.management.enums.CellState;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CellResponse {
    
    private Long cellId;
    private Integer row;
    private Integer col;
    private String name;
    private CellState state;
    private String reserverName;
    private Long boxId;
    private Long cellTypeId;
    private Long cellDetailId;
    private String createBy ;
    private String reservedBy; // nouvel attribut
    private Float tauxDeViabilite; // NEW: exposer le taux depuis ArchiveCell (nullable pour non-supprimées)
}
