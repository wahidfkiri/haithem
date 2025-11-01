package oneTechFold.gestionStock.management.dto.BoxDTO;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BoxRequest {
    
    private String name;
    private Integer rowCount;
    private Integer cols;
    private String description;
    private Long rackId;
}
