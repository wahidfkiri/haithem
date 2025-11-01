package oneTechFold.gestionStock.management.service.cellService;

import lombok.RequiredArgsConstructor;
import oneTechFold.gestionStock.management.dto.CellDetailDTO.CellDetailRequest;
import oneTechFold.gestionStock.management.dto.CellDetailDTO.CellDetailResponse;
import oneTechFold.gestionStock.management.entity.CellDetail;
import oneTechFold.gestionStock.management.mapper.CellDetailMapper;
import oneTechFold.gestionStock.management.repository.CellDetailRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;
import oneTechFold.gestionStock.exception.ResourceNotFoundException;
@RequiredArgsConstructor
@Service
public class CellDetailServiceImpl implements CellDetailService {
    

    private final CellDetailRepository cellDetailRepository;
    private final CellDetailMapper cellDetailMapper;
    
    @Override
    public CellDetailResponse create(CellDetailRequest dto) {
        // Utiliser le mapper pour créer l'entité
        CellDetail cellDetail = cellDetailMapper.toEntity(dto);
        
        CellDetail savedCellDetail = cellDetailRepository.save(cellDetail);
        return cellDetailMapper.toDto(savedCellDetail);
    }
    
    @Override
    public CellDetailResponse getById(Long id) {
        CellDetail cellDetail = cellDetailRepository.findOneById(id)
                .orElseThrow(() -> new ResourceNotFoundException("CellDetail not found with id: " + id));
        return cellDetailMapper.toDto(cellDetail);
    }
    
    @Override
    public CellDetailResponse update(Long id, CellDetailRequest dto) {
        CellDetail existingCellDetail = cellDetailRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("CellDetail not found with id: " + id));
        
        // Utiliser le mapper pour créer une nouvelle entité avec les données du DTO
        CellDetail updatedCellDetailData = cellDetailMapper.toEntity(dto);
        
        // Mettre à jour les champs de l'entité existante
        existingCellDetail.setMotCle(updatedCellDetailData.getMotCle());
        existingCellDetail.setDateFrozen(updatedCellDetailData.getDateFrozen());
        existingCellDetail.setExpiryDate(updatedCellDetailData.getExpiryDate());
        existingCellDetail.setIdentifiant(updatedCellDetailData.getIdentifiant());
        existingCellDetail.setQuantity(updatedCellDetailData.getQuantity());
        existingCellDetail.setNbEchantillons(updatedCellDetailData.getNbEchantillons());
        existingCellDetail.setProprietaire(updatedCellDetailData.getProprietaire());
    existingCellDetail.setDescription(updatedCellDetailData.getDescription());
        
        CellDetail savedCellDetail = cellDetailRepository.save(existingCellDetail);
        return cellDetailMapper.toDto(savedCellDetail);
    }
    
    @Override
    public void delete(Long id) {
        if (!cellDetailRepository.existsById(id)) {
            throw new ResourceNotFoundException("CellDetail not found with id: " + id);
        }
        cellDetailRepository.deleteById(id);
    }
    
    @Override
    public List<CellDetailResponse> getAll() {
        List<CellDetail> cellDetails = cellDetailRepository.findAll();
        return cellDetails.stream()
                .map(cellDetailMapper::toDto)
                .collect(Collectors.toList());
    }

    @Override
    public List<CellDetailResponse> getAllDeleted() {
        List<CellDetail> cellDetails = cellDetailRepository.findAllDeleted();
        return cellDetails.stream()
                .map(cellDetailMapper::toDto)
                .collect(Collectors.toList());
    }

}
