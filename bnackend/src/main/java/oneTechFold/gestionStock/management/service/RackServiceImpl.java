package oneTechFold.gestionStock.management.service;


import oneTechFold.gestionStock.management.dto.RackDTO.RackRequest;
import oneTechFold.gestionStock.management.dto.RackDTO.RackResponse;
import oneTechFold.gestionStock.management.entity.Rack;
import oneTechFold.gestionStock.management.entity.Tank;
import oneTechFold.gestionStock.management.entity.Box;
import oneTechFold.gestionStock.management.mapper.RackMapper;
import oneTechFold.gestionStock.management.repository.RackRepository;
import oneTechFold.gestionStock.management.repository.TankRepository;
import oneTechFold.gestionStock.management.repository.BoxRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;
import oneTechFold.gestionStock.exception.InvalidRequestException;
import oneTechFold.gestionStock.exception.ConflictException;
import oneTechFold.gestionStock.exception.ResourceNotFoundException;

@Service
public class RackServiceImpl implements RackService {

    @Autowired
    private RackRepository rackRepository;
    @Autowired
    private TankRepository tankRepository;
    @Autowired
    private RackMapper rackMapper;
    @Autowired
    private BoxRepository boxRepository;
    @Autowired
    private BoxService boxService;
    
    private static final int MAX_RACKS_PER_TANK = 6;
    
    @Override
    public RackResponse create(RackRequest dto) {
        // Vérifier que le tank est obligatoire et existe
        if (dto.getTankId() == null) {
            throw new InvalidRequestException("Cannot create rack: Tank ID is required");
        }
        
        Tank tank = tankRepository.findById(dto.getTankId())
                .orElseThrow(() -> new RuntimeException("Cannot create rack: Tank not found with id: " + dto.getTankId()));
        
        // Vérifier que le tank n'a pas déjà 6 racks Par tank . get .size
        long currentRackCount = rackRepository.countByTankId(dto.getTankId());
        if (currentRackCount > MAX_RACKS_PER_TANK) {
            throw new ConflictException("Cannot create rack: Tank already has " + currentRackCount + " racks. Maximum allowed is " + MAX_RACKS_PER_TANK);
        }
        
        Rack rack = rackMapper.toEntity(dto);
        rack.setTank(tank);
        
        Rack savedRack = rackRepository.save(rack);
        return rackMapper.toDto(savedRack);
    }
    
    @Override
    public RackResponse getById(Long id) {
        Rack rack = rackRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Rack not found with id: " + id));
        return rackMapper.toDto(rack);
    }
    
    @Override
    public RackResponse update(Long id, RackRequest dto) {
        Rack existingRack = rackRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Rack not found with id: " + id));
        
        // Vérifier que le tank est obligatoire et existe
        if (dto.getTankId() == null) {
            throw new InvalidRequestException("Cannot update rack: Tank ID is required");
        }
        
        Tank tank = tankRepository.findById(dto.getTankId())
                .orElseThrow(() -> new RuntimeException("Cannot update rack: Tank not found with id: " + dto.getTankId()));
        
        // Utiliser le mapper pour créer une nouvelle entité avec les données du DTO
        Rack updatedRackData = rackMapper.toEntity(dto);
        
        // Mettre à jour les champs de l'entité existante
        existingRack.setName(updatedRackData.getName());
        existingRack.setDescription(updatedRackData.getDescription());
        existingRack.setTank(tank);
        
        Rack savedRack = rackRepository.save(existingRack);
        return rackMapper.toDto(savedRack);
    }
    
    @Override
    @Transactional
    public void delete(Long id) {
        if (!rackRepository.existsById(id)) {
            throw new ResourceNotFoundException("Rack not found with id: " + id);
        }
        
        try {
            // 1. Récupérer toutes les boxes liées à la rack
            List<Box> boxes = boxRepository.findByRackId(id);
            
            // 2. Supprimer les boxes liées à la rack (soft delete)
            for (Box box : boxes) {
                try {
                    boxService.delete(box.getId());
                } catch (Exception e) {
                    // Log l'erreur mais continue avec les autres boxes
                    System.err.println("Erreur lors de la suppression de la box " + box.getId() + ": " + e.getMessage());
                }
            }
            
            // 3. Supprimer le rack (soft delete)
            rackRepository.deleteById(id);
            
        } catch (Exception e) {
            // Log l'erreur complète pour le débogage
            System.err.println("Erreur lors de la suppression du rack " + id + ": " + e.getMessage());
            e.printStackTrace();
            throw new RuntimeException("Erreur lors de la suppression du rack: " + e.getMessage(), e);
        }
    }
    
    @Override
    public List<RackResponse> getAll() {
        List<Rack> racks = rackRepository.findAll();
        return racks.stream()
                .map(rackMapper::toDto)
                .collect(Collectors.toList());
    }
    

}
