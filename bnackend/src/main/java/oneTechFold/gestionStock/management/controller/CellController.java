package oneTechFold.gestionStock.management.controller;

import oneTechFold.gestionStock.management.dto.CellDTO.CellRequest;
import oneTechFold.gestionStock.management.dto.CellDTO.CellResponse;
import oneTechFold.gestionStock.management.dto.CellDTO.CellMultipleRequest;
import oneTechFold.gestionStock.management.dto.CellDTO.CellMultipleResponse;
import oneTechFold.gestionStock.management.dto.CellDTO.CellExcelImportResponse;
import oneTechFold.gestionStock.management.dto.Historique.HistoriqueResponse;
import oneTechFold.gestionStock.management.service.cellService.CellService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/cells")
public class CellController {
    
    @Autowired
    private CellService cellService;
    
    // ===== ENDPOINTS CRUD DE BASE =====
    
    @GetMapping("/{id}")
    public ResponseEntity<CellResponse> getCellById(@PathVariable Long id) {
        CellResponse response = cellService.getById(id);
        return ResponseEntity.ok(response);
    }
    
    @PutMapping("/{id}")
    public ResponseEntity<CellResponse> updateCell(@PathVariable Long id, @RequestBody CellRequest request) {
        CellResponse response = cellService.update(id, request);
        return ResponseEntity.ok(response);
    }
    // Supprime le contenu (cellDetail et cellType) d'une cellule et supprime le CellDetail si plus utilisé.
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteCellContent(@PathVariable Long id) {
        cellService.deleteContentById(id);
        return ResponseEntity.noContent().build();
    }
    
    @GetMapping
    public ResponseEntity<List<CellResponse>> getAllCells() {
        List<CellResponse> response = cellService.getAll();
        return ResponseEntity.ok(response);
    }

    @GetMapping("/all")
    public ResponseEntity<List<CellResponse>> getALLDeletedAndNotDeleted() {
        List<CellResponse> response = cellService.getALLDeletedAndNotDeleted();
        return ResponseEntity.ok(response);
    }

    @GetMapping("/deleted")
    public ResponseEntity<List<CellResponse>> getALLDeleted() {
        List<CellResponse> response = cellService.getALLDeleted();

        return ResponseEntity.ok(response);
    }


    
    // ===== ENDPOINTS SPÉCIFIQUES =====
    
    @GetMapping("/position")
    public ResponseEntity<CellResponse> getCellByPosition(
            @RequestParam Integer row,
            @RequestParam Integer col) {
        CellResponse response = cellService.getByRowAndCol(row, col);
        return ResponseEntity.ok(response);
    }
    
    @PutMapping("/position")
    public ResponseEntity<CellResponse> updateCellByPosition(
            @RequestParam Integer row,
            @RequestParam Integer col,
            @RequestParam Long boxId,
            @RequestBody CellRequest request) {
        CellResponse response = cellService.updateByRowAndCol(row, col, boxId, request);
        return ResponseEntity.ok(response);
    }
    
    // Supprime le contenu (cellDetail et cellType) d'une cellule trouvée par row, col, boxId
    @DeleteMapping("/position")
    public ResponseEntity<Void> deleteCellContentByPosition(
            @RequestParam Integer row,
            @RequestParam Integer col,
            @RequestParam Long boxId,
            @RequestParam Float tauxDeViabilite) {
        cellService.deleteContentByRowAndCol(row, col, boxId, tauxDeViabilite);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/multiple")
    public ResponseEntity<CellMultipleResponse> updateMultipleCells(@RequestBody CellMultipleRequest request) {
        CellMultipleResponse response = cellService.updateMultiple(request);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/import-excel")
    public ResponseEntity<CellExcelImportResponse> importCellsFromExcel(
            @RequestParam("file") MultipartFile file,
            @RequestParam("boxId") Long boxId) {
        CellExcelImportResponse response = cellService.updateMultipleFromExcel(file, boxId);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/historique")
    public ResponseEntity<HistoriqueResponse> getAllHistorique() {
        HistoriqueResponse response=cellService.getHistorique();
        return ResponseEntity.ok(response);
    }
}