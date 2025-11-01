package oneTechFold.gestionStock.management.controller;

import oneTechFold.gestionStock.management.dto.CellTypeDTO.CellTypeRequest;
import oneTechFold.gestionStock.management.dto.CellTypeDTO.CellTypeResponse;
import oneTechFold.gestionStock.management.service.cellService.CellTypeService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/cell-types")
public class CellTypeController {
    
    @Autowired
    private CellTypeService cellTypeService;
    
    // ===== ENDPOINTS CRUD DE BASE =====
    
    @PostMapping
    public ResponseEntity<CellTypeResponse> createCellType(@RequestBody CellTypeRequest request) {
        CellTypeResponse response = cellTypeService.create(request);
        return new ResponseEntity<>(response, HttpStatus.CREATED);
    }
    
    @GetMapping("/{id}")
    public ResponseEntity<CellTypeResponse> getCellTypeById(@PathVariable Long id) {
        CellTypeResponse response = cellTypeService.getById(id);
        return ResponseEntity.ok(response);
    }
    
    @PutMapping("/{id}")
    public ResponseEntity<CellTypeResponse> updateCellType(@PathVariable Long id, @RequestBody CellTypeRequest request) {
        CellTypeResponse response = cellTypeService.update(id, request);
        return ResponseEntity.ok(response);
    }
    
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteCellType(@PathVariable Long id) {
        cellTypeService.delete(id);
        return ResponseEntity.noContent().build();
    }
    
    @GetMapping
    public ResponseEntity<List<CellTypeResponse>> getAllCellTypes() {
        List<CellTypeResponse> response = cellTypeService.getAll();
        return ResponseEntity.ok(response);
    }
    

}
