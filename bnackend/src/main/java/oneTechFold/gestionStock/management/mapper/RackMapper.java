package oneTechFold.gestionStock.management.mapper;

import oneTechFold.gestionStock.management.dto.RackDTO.RackRequest;
import oneTechFold.gestionStock.management.dto.RackDTO.RackResponse;
import oneTechFold.gestionStock.management.dto.RackDTO.RackSummaryResponse;
import oneTechFold.gestionStock.management.dto.BoxDTO.BoxSummary;
import oneTechFold.gestionStock.management.entity.Rack;
import oneTechFold.gestionStock.management.entity.Box;
import oneTechFold.gestionStock.management.repository.BoxRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.stream.Collectors;

@Component
public class RackMapper {
    @Autowired
    private BoxRepository boxRepository;
    @Autowired
    private BoxMapper boxMapper;
    
    public RackResponse toDto(Rack entity) {
        if (entity == null) {
            return null;
        }
        
        return RackResponse.builder()
                .rackId(entity.getId())
                .name(entity.getName())
                .description(entity.getDescription())
                .tankId(entity.getTank() != null ? entity.getTank().getId() : null)
                .build();
    }
    
    public Rack toEntity(RackRequest dto) {
        if (dto == null) {
            return null;
        }
        
        return Rack.builder()
                .name(dto.getName())
                .description(dto.getDescription())
                .build();
    }
    
    public RackSummaryResponse toSummaryDto(Rack entity) {
        if (entity == null) {
            return null;
        }
        
        // Utiliser les repository pour calculer les vraies statistiques
        long totalBoxes = boxRepository.countByRackId(entity.getId());
        
        // Récupérer les boxes du rack et les convertir en résumés
        List<Box> boxes = boxRepository.findByRackId(entity.getId());
        List<BoxSummary> boxSummaries = boxes.stream()
                .map(boxMapper::toSummaryDto)
                .collect(Collectors.toList());
        
        return RackSummaryResponse.builder()
                .rackId(entity.getId())
                .name(entity.getName())
                .totalBoxes(totalBoxes)
                .boxes(boxSummaries)
                .build();
    }
}
