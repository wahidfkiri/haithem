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
public class CellDetailResponse {
    
    private Long cellDetailId;
    private String motCle;
    private LocalDate dateFrozen;
    private LocalDate expiryDate;
    private String identifiant;
    private Float nbEchantillons;
    private String proprietaire;
    private Float nombreCell;
    private String description;
}
