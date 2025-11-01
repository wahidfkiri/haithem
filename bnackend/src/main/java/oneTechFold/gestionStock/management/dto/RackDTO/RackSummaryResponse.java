package oneTechFold.gestionStock.management.dto.RackDTO;

import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import oneTechFold.gestionStock.management.dto.BoxDTO.BoxSummary;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RackSummaryResponse {
    
    private Long rackId;
    private String name;
    private long totalBoxes;
    private List<BoxSummary> boxes;

}
