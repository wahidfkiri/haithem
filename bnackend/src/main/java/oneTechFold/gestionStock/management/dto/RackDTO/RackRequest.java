package oneTechFold.gestionStock.management.dto.RackDTO;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RackRequest {
    
    private String name;
    private String description;
    private Long tankId;
}
