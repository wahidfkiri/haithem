package oneTechFold.gestionStock.management.dto.CellDTO;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CellPosition {
    private int row;
    private int col;
}
