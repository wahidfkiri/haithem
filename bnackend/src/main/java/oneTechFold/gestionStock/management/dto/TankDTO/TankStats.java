package oneTechFold.gestionStock.management.dto.TankDTO;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TankStats {
    private long totalRacks;
    private long totalBoxes;
    private long totalCells;
    private long totalCellsEmpty;
    private long totalCellsFull;
    private long totalCellsRESERVED;
}
