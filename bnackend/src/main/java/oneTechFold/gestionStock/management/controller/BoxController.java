package oneTechFold.gestionStock.management.controller;

import oneTechFold.gestionStock.management.dto.BoxDTO.BoxRequest;
import oneTechFold.gestionStock.management.dto.BoxDTO.BoxResponse;
import oneTechFold.gestionStock.management.service.BoxService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/boxes")
public class BoxController {
    
    @Autowired
    private BoxService boxService;
    
    // ===== ENDPOINTS CRUD DE BASE =====
    
    @PostMapping
    public ResponseEntity<BoxResponse> createBox(@RequestBody BoxRequest request) {
        BoxResponse response = boxService.create(request);
        return new ResponseEntity<>(response, HttpStatus.CREATED);
    }
    
    @GetMapping("/{id}")
    public ResponseEntity<BoxResponse> getBoxById(@PathVariable Long id) {
        BoxResponse response = boxService.getById(id);
        return ResponseEntity.ok(response);
    }
    
    @PutMapping("/{id}")
    public ResponseEntity<BoxResponse> updateBox(@PathVariable Long id, @RequestBody BoxRequest request) {
        BoxResponse response = boxService.update(id, request);
        return ResponseEntity.ok(response);
    }
    
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteBox(@PathVariable Long id) {
        boxService.delete(id);
        return ResponseEntity.noContent().build();
    }
    
    @GetMapping
    public ResponseEntity<List<BoxResponse>> getAllBoxes() {
        List<BoxResponse> response = boxService.getAll();
        return ResponseEntity.ok(response);
    }
    
    @GetMapping("/{id}/cells/export-csv")
    public ResponseEntity<byte[]> exportCellsCsv(@PathVariable Long id) {
        byte[] csvContent = boxService.exportCellsCsv(id);
        String boxName = boxService.getById(id).getName();
        HttpHeaders headers = new HttpHeaders();
        headers.set(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=" + boxName + "-cells.csv");
        headers.setContentType(MediaType.parseMediaType("text/csv"));
        return new ResponseEntity<>(csvContent, headers, HttpStatus.OK);
    }

    @GetMapping("/{id}/cells/export-excel")
    public ResponseEntity<byte[]> exportCellsExcel(@PathVariable Long id) {
        byte[] excelContent = boxService.exportCellsExcel(id);
        String boxName = boxService.getById(id).getName();
        HttpHeaders headers = new HttpHeaders();
        headers.set(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=" + boxName + "-cells.xlsx");
        headers.setContentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"));
        return new ResponseEntity<>(excelContent, headers, HttpStatus.OK);
    }
}
