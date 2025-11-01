package oneTechFold.gestionStock.management.controller;
import oneTechFold.gestionStock.management.dto.CellDetailDTO.CellDetailRequest;
import oneTechFold.gestionStock.management.dto.CellDetailDTO.CellDetailResponse;
import oneTechFold.gestionStock.management.service.cellService.CellDetailService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/cell-details")
public class CellDetailController {
    
    @Autowired
    private CellDetailService cellDetailService;
    
    // ===== ENDPOINTS CRUD DE BASE =====
    
    @PostMapping
    public ResponseEntity<CellDetailResponse> createCellDetail(@RequestBody CellDetailRequest request) {
        CellDetailResponse response = cellDetailService.create(request);
        return new ResponseEntity<>(response, HttpStatus.CREATED);
    }
    
    @GetMapping("/{id}")
    public ResponseEntity<CellDetailResponse> getCellDetailById(@PathVariable Long id) {
        CellDetailResponse response = cellDetailService.getById(id);
        return ResponseEntity.ok(response);
    }
    
    @PutMapping("/{id}")
    public ResponseEntity<CellDetailResponse> updateCellDetail(@PathVariable Long id, @RequestBody CellDetailRequest request) {
        CellDetailResponse response = cellDetailService.update(id, request);
        return ResponseEntity.ok(response);
    }
    
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteCellDetail(@PathVariable Long id) {
        cellDetailService.delete(id);
        return ResponseEntity.noContent().build();
    }
    
    @GetMapping
    public ResponseEntity<List<CellDetailResponse>> getAllCellDetails() {
        List<CellDetailResponse> response = cellDetailService.getAll();
        return ResponseEntity.ok(response);
    }

    @GetMapping("/deleted")
    public ResponseEntity<List<CellDetailResponse>> getALLDeleted() {
        List<CellDetailResponse> response = cellDetailService.getAllDeleted();
        return ResponseEntity.ok(response);
    }
}
