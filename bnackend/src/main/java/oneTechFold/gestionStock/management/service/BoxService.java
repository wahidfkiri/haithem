package oneTechFold.gestionStock.management.service;

import oneTechFold.gestionStock.management.dto.BoxDTO.BoxRequest;
import oneTechFold.gestionStock.management.dto.BoxDTO.BoxResponse;

import java.util.List;

public interface BoxService {
    
    // ===== MÉTHODES CRUD DE BASE =====
    
    BoxResponse create(BoxRequest dto);
    
    BoxResponse getById(Long id);
    
    BoxResponse update(Long id, BoxRequest dto);
    
    void delete(Long id);
    
    List<BoxResponse> getAll();
    
    /**
     * Génère un CSV des cellules (full ou reserved) d'un box donné et retourne le contenu sous forme de byte[]
     */
    byte[] exportCellsCsv(Long boxId);

    byte[] exportCellsExcel(Long boxId);
}
