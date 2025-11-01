package oneTechFold.gestionStock.management.service.cellService;

import oneTechFold.gestionStock.management.dto.CellTypeDTO.CellTypeRequest;
import oneTechFold.gestionStock.management.dto.CellTypeDTO.CellTypeResponse;
import oneTechFold.gestionStock.management.entity.CellType;
import oneTechFold.gestionStock.management.mapper.CellTypeMapper;
import oneTechFold.gestionStock.management.repository.CellTypeRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;
import oneTechFold.gestionStock.exception.ResourceNotFoundException;

@Service
public class CellTypeServiceImpl implements CellTypeService {
    
    @Autowired
    private CellTypeRepository cellTypeRepository;
    
    @Autowired
    private CellTypeMapper cellTypeMapper;
    
    @Override
    public CellTypeResponse create(CellTypeRequest dto) {
        CellType cellType = cellTypeMapper.toEntity(dto);
        CellType savedCellType = cellTypeRepository.save(cellType);
        return cellTypeMapper.toDto(savedCellType);
    }
    
    @Override
    public CellTypeResponse getById(Long id) {
        CellType cellType = cellTypeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("CellType not found with id: " + id));
        return cellTypeMapper.toDto(cellType);
    }
    
    @Override
    public CellTypeResponse update(Long id, CellTypeRequest dto) {
        CellType existingCellType = cellTypeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("CellType not found with id: " + id));
        
        // Utiliser le mapper pour créer une nouvelle entité avec les données du DTO
        CellType updatedCellTypeData = cellTypeMapper.toEntity(dto);
        
        // Mettre à jour les champs de l'entité existante
        existingCellType.setName(updatedCellTypeData.getName());
        
        CellType savedCellType = cellTypeRepository.save(existingCellType);
        return cellTypeMapper.toDto(savedCellType);
    }
    
    @Override
    public void delete(Long id) {
        if (!cellTypeRepository.existsById(id)) {
            throw new ResourceNotFoundException("CellType not found with id: " + id);
        }
        cellTypeRepository.deleteById(id);
    }
    
    @Override
    public List<CellTypeResponse> getAll() {
        List<CellType> cellTypes = cellTypeRepository.findAll();
        return cellTypes.stream()
                .map(cellTypeMapper::toDto)
                .collect(Collectors.toList());
    }
    

}
