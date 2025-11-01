package oneTechFold.gestionStock.management.dto.CellDTO;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import oneTechFold.gestionStock.management.enums.CellState;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CellMultipleRequest {
    private CellState state;
    private Long boxId;
    private Long cellTypeId;
    private Long cellDetailId;
    private String name;
    private String reserverName;
    private List<CellPosition> positions;
}
