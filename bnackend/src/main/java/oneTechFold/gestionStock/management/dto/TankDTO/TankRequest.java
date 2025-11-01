package oneTechFold.gestionStock.management.dto.TankDTO;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TankRequest {
    
    private String name;
    private String description;
}
