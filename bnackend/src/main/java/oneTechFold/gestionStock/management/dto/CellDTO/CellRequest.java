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
public class CellRequest {
    
    private Integer row;
    private Integer col;
    private String name;
    private CellState state;
    private Long boxId;
    private Long cellTypeId;
    private Long cellDetailId;
    private String reserverName;
    private String reservedBy; // nouvel attribut
    
}
