package oneTechFold.gestionStock.management.dto.TankDTO;

import oneTechFold.gestionStock.management.dto.RackDTO.RackSummaryResponse;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TankPageResponse {
    private Long tankId;
    private String name;
    private List<RackSummaryResponse> racks;
    private TankStats stats;
}
