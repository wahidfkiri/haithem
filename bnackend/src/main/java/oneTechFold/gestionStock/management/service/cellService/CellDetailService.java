package oneTechFold.gestionStock.management.service.cellService;

import oneTechFold.gestionStock.management.dto.CellDetailDTO.CellDetailRequest;
import oneTechFold.gestionStock.management.dto.CellDetailDTO.CellDetailResponse;

import java.util.List;

public interface CellDetailService {
    
    // ===== MÉTHODES CRUD DE BASE =====
    
    CellDetailResponse create(CellDetailRequest dto);
    
    CellDetailResponse getById(Long id);
    
    CellDetailResponse update(Long id, CellDetailRequest dto);
    
    void delete(Long id);
    
    List<CellDetailResponse> getAll();
    List<CellDetailResponse> getAllDeleted();
}
