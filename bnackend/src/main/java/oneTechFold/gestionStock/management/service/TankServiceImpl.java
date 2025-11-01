package oneTechFold.gestionStock.management.service;


import oneTechFold.gestionStock.management.dto.TankDTO.TankRequest;
import oneTechFold.gestionStock.management.dto.TankDTO.TankResponse;
import oneTechFold.gestionStock.management.dto.TankDTO.TankStats;
import oneTechFold.gestionStock.management.dto.PageResponse;
import oneTechFold.gestionStock.management.dto.TankDTO.TankPageResponse;
import oneTechFold.gestionStock.management.entity.Tank;
import oneTechFold.gestionStock.management.entity.Rack;
import oneTechFold.gestionStock.management.mapper.TankMapper;
import oneTechFold.gestionStock.management.repository.RackRepository;
import oneTechFold.gestionStock.management.repository.TankRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;
import oneTechFold.gestionStock.exception.ResourceNotFoundException;

@Service
public class TankServiceImpl implements TankService {

    @Autowired
    private TankRepository tankRepository;
    @Autowired
    private RackRepository rackRepository;
    @Autowired
    private RackService rackService;
    @Autowired
    private TankMapper tankMapper;

    @Override
    public TankResponse create(TankRequest dto) {
        Tank tank = tankMapper.toEntity(dto);
        Tank savedTank = tankRepository.save(tank);
        return tankMapper.toDto(savedTank);
    }
    
    @Override
    public TankResponse update(Long id, TankRequest dto) {
        Tank existingTank = tankRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Tank not found with id: " + id));
        
        existingTank.setName(dto.getName());
        existingTank.setDescription(dto.getDescription());
        
        Tank updatedTank = tankRepository.save(existingTank);
        return tankMapper.toDto(updatedTank);
    }
    
    @Override
    public void delete(Long id) {
        if (!tankRepository.existsById(id)) {
            throw new ResourceNotFoundException("Tank not found with id: " + id);
        }
        // 1. Récupérer toutes les racks liées à la tank
        List<Rack> racks = rackRepository.findByTankId(id);
        // 2. Supprime les racks liées à la tank
        for (Rack rack : racks) {
            rackService.delete(rack.getId());
        }
        tankRepository.deleteById(id);
    }
    
    @Override
    public TankResponse get(Long id) {
        Tank tank = tankRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Tank not found with id: " + id));
        return tankMapper.toDto(tank);
    }
    
    @Override
    public List<TankResponse> getAll() {
        List<Tank> tanks = tankRepository.findAll();
        return tanks.stream()
                .map(tankMapper::toDto)
                .collect(Collectors.toList());
    }
    
    @Override
    public TankStats getStats(Long tankId) {
        // Vérifier que le tank existe et utiliser le mapper pour calculer les statistiques
        Tank tank = tankRepository.findById(tankId)
                .orElseThrow(() -> new ResourceNotFoundException("Tank not found with id: " + tankId));
        
        return tankMapper.toStatsDto(tank);
    }
    
    @Override
    public PageResponse<TankPageResponse> listPaginated(int page, int size) {
        // Forcer la taille à 1 pour avoir exactement 1 tank par page
        size = 1;
        
        Pageable pageable = PageRequest.of(page, size);
        Page<Tank> tankPage = tankRepository.findAll(pageable);

        List<TankPageResponse> tankDTOs = tankPage.getContent().stream()
                .map(tankMapper::toPageDto)
                .collect(Collectors.toList());
        
        return PageResponse.<TankPageResponse>builder()
                .content(tankDTOs)
                .pageNumber(page)
                .totalElements(tankPage.getTotalElements())
                .build();
    }
}
