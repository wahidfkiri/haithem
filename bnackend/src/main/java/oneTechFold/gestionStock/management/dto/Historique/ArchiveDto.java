package oneTechFold.gestionStock.management.dto.Historique;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ArchiveDto {
    private LocalDateTime deleteAt;
    private String deleteBy;
    private String path;
}
