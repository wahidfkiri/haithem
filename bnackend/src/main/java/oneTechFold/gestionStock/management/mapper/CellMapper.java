package oneTechFold.gestionStock.management.mapper;

import oneTechFold.gestionStock.management.dto.CellDTO.CellRequest;
import oneTechFold.gestionStock.management.dto.CellDTO.CellResponse;
import oneTechFold.gestionStock.management.entity.Cell;
import org.springframework.stereotype.Component;

@Component
public class CellMapper {
    
    public CellResponse toDto(Cell entity) {
        if (entity == null) {
            return null;
        }

        
    return CellResponse.builder()
                .cellId(entity.getId())
                .row(entity.getRow())
                .col(entity.getCol())
                .name(entity.getName())
                .state(entity.getState())
                .reserverName(entity.getReserverName())
                .boxId(entity.getBox() != null ? entity.getBox().getId() : null)
                .cellTypeId(entity.getCellType() != null ? entity.getCellType().getId() : null)
                .cellDetailId(entity.getCellDetail() != null ? entity.getCellDetail().getId() : null)
                .reservedBy(entity.getReservedBy())
                // Remonter le createBy depuis CellDetail (et non depuis Cell)
                .createBy(entity.getCellDetail() != null ? entity.getCellDetail().getCreateBy() : null)
                .build();
    }
    
    public Cell toEntity(CellRequest dto) {
        if (dto == null) {
            return null;
        }
        
    // Le champ createBy est hérité de BaseEntity et n'entre pas dans le builder Lombok de la sous‑classe.
    // On le fixera dans le service après la construction si fourni.
    return Cell.builder()
        .row(dto.getRow())
        .col(dto.getCol())
        .name(dto.getName())
        .state(dto.getState())
        .reservedBy(dto.getReservedBy())
        .reserverName(dto.getReserverName())
        .build();
    }
}
