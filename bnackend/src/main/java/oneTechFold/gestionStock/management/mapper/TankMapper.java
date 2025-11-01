package oneTechFold.gestionStock.management.mapper;

import oneTechFold.gestionStock.management.dto.TankDTO.TankRequest;
import oneTechFold.gestionStock.management.dto.TankDTO.TankResponse;
import oneTechFold.gestionStock.management.dto.TankDTO.TankPageResponse;
import oneTechFold.gestionStock.management.dto.TankDTO.TankStats;
import oneTechFold.gestionStock.management.dto.RackDTO.RackSummaryResponse;
import oneTechFold.gestionStock.management.entity.Tank;
import oneTechFold.gestionStock.management.entity.Rack;
import oneTechFold.gestionStock.management.repository.RackRepository;
import oneTechFold.gestionStock.management.repository.BoxRepository;
import oneTechFold.gestionStock.management.repository.CellRepository;
import oneTechFold.gestionStock.management.enums.CellState;
import org.springframework.stereotype.Component;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.List;
import java.util.stream.Collectors;

@Component
public class TankMapper {

    @Autowired
    private RackRepository rackRepository;
    @Autowired
    private RackMapper rackMapper;
    @Autowired
    private BoxRepository boxRepository;
    @Autowired
    private CellRepository cellRepository;
    
    public TankResponse toDto(Tank entity) {
        if (entity == null) {
            return null;
        }
        
        return TankResponse.builder()
                .tankId(entity.getId())
                .name(entity.getName())
                .description(entity.getDescription())
                .build();
    }
    
    public Tank toEntity(TankRequest dto) {
        if (dto == null) {
            return null;
        }
        
        return Tank.builder()
                .name(dto.getName())
                .description(dto.getDescription())
                .build();
    }
    
    public TankStats toStatsDto(Tank entity) {
        if (entity == null) {
            return null;
        }
        
        long totalRacks = rackRepository.countByTankId(entity.getId());
        long totalBoxes = boxRepository.countByTankId(entity.getId());
        long totalCells = cellRepository.countBytankId(entity.getId());
        long totalCellsEmpty = cellRepository.countByState(CellState.EMPTY);
        long totalCellsFull = cellRepository.countByState(CellState.FULL);
        long totalCellsRESERVED = cellRepository.countByState(CellState.RESERVED);
        
        return TankStats.builder()
                .totalRacks(totalRacks)
                .totalBoxes(totalBoxes)
                .totalCells(totalCells)
                .totalCellsEmpty(totalCellsEmpty)
                .totalCellsFull(totalCellsFull)
                .totalCellsRESERVED(totalCellsRESERVED)
                .build();
    }
    
    public TankPageResponse toPageDto(Tank entity) {
        if (entity == null) {
            return null;
        }
        
        // Récupérer les racks du tank et les convertir en résumés
        List<Rack> racks = rackRepository.findByTankId(entity.getId());
        List<RackSummaryResponse> rackSummaries = racks.stream()
                .limit(6) // Maximum 6 racks par tank comme demandé
                .map(rackMapper::toSummaryDto)
                .collect(Collectors.toList());
        
        // Récupérer les statistiques du tank
        TankStats tankStats = toStatsDto(entity);
        
        return TankPageResponse.builder()
                .tankId(entity.getId())
                .name(entity.getName())
                .racks(rackSummaries)
                .stats(tankStats)
                .build();
    }
}
