package oneTechFold.gestionStock.management.service.cellService;

import oneTechFold.gestionStock.management.dto.CellDTO.CellRequest;
import oneTechFold.gestionStock.management.dto.CellDTO.CellResponse;
import oneTechFold.gestionStock.management.dto.CellDTO.CellMultipleRequest;
import oneTechFold.gestionStock.management.dto.CellDTO.CellMultipleResponse;
import oneTechFold.gestionStock.management.dto.CellDTO.CellExcelImportResponse;
import oneTechFold.gestionStock.management.dto.Historique.HistoriqueResponse;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

public interface CellService {
    
    // ===== MÉTHODES CRUD DE BASE =====
    
    CellResponse create(CellRequest dto);

    List<CellResponse> getALLDeleted();
    List<CellResponse> getALLDeletedAndNotDeleted();
    
    CellResponse getById(Long id);
    
    CellResponse update(Long id, CellRequest dto);
    
    void delete(Long id);
    
    List<CellResponse> getAll();
    
    // ===== MÉTHODES SPÉCIFIQUES =====
    
    CellResponse getByRowAndCol(Integer row, Integer col);
    
    CellResponse updateByRowAndCol(Integer row, Integer col, Long boxId, CellRequest dto);
    
    /**
     * Supprime le contenu (cellDetail et cellType) d'une cellule et supprime le CellDetail si plus utilisé.
     */
    void deleteContentById(Long cellId);

    /**
     * Supprime le contenu (cellDetail et cellType) d'une cellule trouvée par row, col, boxId.
     */
    void deleteContentByRowAndCol(Integer row, Integer col, Long boxId, Float tauxDeViabilite);

    CellMultipleResponse updateMultiple(CellMultipleRequest dto);

    /**
     * Met à jour plusieurs cellules à partir d'un fichier Excel
     */
    CellExcelImportResponse updateMultipleFromExcel(MultipartFile file, Long boxId);

    HistoriqueResponse getHistorique();

}
