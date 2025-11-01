package oneTechFold.gestionStock.management.mapper;

import oneTechFold.gestionStock.management.dto.CellTypeDTO.CellTypeRequest;
import oneTechFold.gestionStock.management.dto.CellTypeDTO.CellTypeResponse;
import oneTechFold.gestionStock.management.entity.CellType;
import org.springframework.stereotype.Component;

@Component
public class CellTypeMapper {
    
    public CellTypeResponse toDto(CellType entity) {
        if (entity == null) {
            return null;
        }
        
        return CellTypeResponse.builder()
                .cellTypeId(entity.getId())
                .name(entity.getName())
                .description(entity.getDescription())
                .build();
    }
    
    public CellType toEntity(CellTypeRequest dto) {
        if (dto == null) {
            return null;
        }
        
        return CellType.builder()
                .name(dto.getName())
                .description(dto.getDescription())
                .build();
    }
}
