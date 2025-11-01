package oneTechFold.gestionStock.management.dto.Historique;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class HistoriqueResponse {
    private List<HistoriqueDto> historiques;
    private List<ArchiveDto> archives;
}
