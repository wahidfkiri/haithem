package oneTechFold.gestionStock.management.dto.BoxDTO;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BoxSummary {
    private Long boxId;
    private String name;
    private long emptyCells;
    private long fullCells;
    private long reservedCells;
}
