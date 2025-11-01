package oneTechFold.gestionStock.management.mapper;

import oneTechFold.gestionStock.management.dto.BoxDTO.BoxRequest;
import oneTechFold.gestionStock.management.dto.BoxDTO.BoxResponse;
import oneTechFold.gestionStock.management.dto.BoxDTO.BoxSummary;
import oneTechFold.gestionStock.management.entity.Box;
import org.springframework.stereotype.Component;

@Component
public class BoxMapper {
    
    public BoxResponse toDto(Box entity) {
        if (entity == null) {
            return null;
        }
        
        return BoxResponse.builder()
                .boxId(entity.getId())
                .name(entity.getName())
                .rowCount(entity.getRowCount())
                .cols(entity.getCols())
                .description(entity.getDescription())
                .rackId(entity.getRack() != null ? entity.getRack().getId() : null)
                .build();
    }
    
    public Box toEntity(BoxRequest dto) {
        if (dto == null) {
            return null;
        }
        
        return Box.builder()
                .name(dto.getName())
                .rowCount(dto.getRowCount())
                .cols(dto.getCols())
                .description(dto.getDescription())
                .build();
    }
    
    public BoxSummary toSummaryDto(Box entity) {
        if (entity == null) {
            return null;
        }
        
        // Calculer les cellules vides et pleines
        long emptyCells = 0;
        long fullCells = 0;
        long reservedCells = 0;
        
        if (entity.getCells() != null) {
            for (var cell : entity.getCells()) {
                if (cell.getState() != null) {
                    switch (cell.getState().name()) {
                        case "EMPTY":
                            emptyCells++;
                            break;
                        case "FULL":
                            fullCells++;
                            break;
                        case "RESERVED":
                            reservedCells++;
                            break;
                    }
                }
            }
        }
        
        return BoxSummary.builder()
                .boxId(entity.getId())
                .name(entity.getName())
                .emptyCells(emptyCells)
                .fullCells(fullCells)
                .reservedCells(reservedCells)
                .build();
    }
}
