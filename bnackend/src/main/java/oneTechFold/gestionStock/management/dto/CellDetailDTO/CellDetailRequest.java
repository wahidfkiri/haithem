package oneTechFold.gestionStock.management.dto.CellDetailDTO;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CellDetailRequest {
    
    private String motCle;
    private LocalDate dateFrozen;
    private LocalDate expiryDate;
    private String identifiant;
    private Float nombreCell;
    private Float nbEchantillons;
    private String proprietaire;
    private String description;
}
