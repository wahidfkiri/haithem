package oneTechFold.gestionStock.management.mapper;

import oneTechFold.gestionStock.management.dto.CellDetailDTO.CellDetailRequest;
import oneTechFold.gestionStock.management.dto.CellDetailDTO.CellDetailResponse;
import oneTechFold.gestionStock.management.entity.CellDetail;
import org.springframework.stereotype.Component;

@Component
public class CellDetailMapper {
    
    public CellDetailResponse toDto(CellDetail entity) {
        if (entity == null) {
            return null;
        }
        
        return CellDetailResponse.builder()
                .cellDetailId(entity.getId())
                .motCle(entity.getMotCle())
                .dateFrozen(entity.getDateFrozen())
                .expiryDate(entity.getExpiryDate())
                .identifiant(entity.getIdentifiant())
                .nombreCell(entity.getQuantity())
                .nbEchantillons(entity.getNbEchantillons())
                .proprietaire(entity.getProprietaire())
                .description(entity.getDescription())
                .build();
    }
    
    public CellDetail toEntity(CellDetailRequest dto) {
        if (dto == null) {
            return null;
        }
        
        return CellDetail.builder()
                .motCle(dto.getMotCle())
                .dateFrozen(dto.getDateFrozen())
                .expiryDate(dto.getExpiryDate())
                .identifiant(dto.getIdentifiant())
                .quantity(dto.getNombreCell())
                .nbEchantillons(dto.getNbEchantillons())
                .proprietaire(dto.getProprietaire())
                .description(dto.getDescription())
                .build();
    }
}
