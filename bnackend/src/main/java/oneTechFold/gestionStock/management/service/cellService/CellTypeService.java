package oneTechFold.gestionStock.management.service.cellService;

import oneTechFold.gestionStock.management.dto.CellTypeDTO.CellTypeRequest;
import oneTechFold.gestionStock.management.dto.CellTypeDTO.CellTypeResponse;

import java.util.List;

public interface CellTypeService {
    
    // ===== MÉTHODES CRUD DE BASE =====
    
    CellTypeResponse create(CellTypeRequest dto);
    
    CellTypeResponse getById(Long id);
    
    CellTypeResponse update(Long id, CellTypeRequest dto);
    
    void delete(Long id);
    
    List<CellTypeResponse> getAll();
    

}
