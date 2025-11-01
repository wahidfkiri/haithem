package oneTechFold.gestionStock.management.dto.RackDTO;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RackResponse {
    
    private Long rackId;
    private String name;
    private String description;
    private Long tankId;
}
