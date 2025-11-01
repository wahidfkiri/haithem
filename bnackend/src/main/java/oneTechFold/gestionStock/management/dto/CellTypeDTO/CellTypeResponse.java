package oneTechFold.gestionStock.management.dto.CellTypeDTO;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CellTypeResponse {
    
    private Long cellTypeId;
    private String name;
    private String description;
}
