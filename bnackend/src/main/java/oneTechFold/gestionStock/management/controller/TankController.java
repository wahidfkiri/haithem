package oneTechFold.gestionStock.management.controller;

import oneTechFold.gestionStock.management.dto.TankDTO.TankRequest;
import oneTechFold.gestionStock.management.dto.TankDTO.TankResponse;
import oneTechFold.gestionStock.management.dto.TankDTO.TankStats;
import oneTechFold.gestionStock.management.dto.PageResponse;
import oneTechFold.gestionStock.management.dto.TankDTO.TankPageResponse;
import oneTechFold.gestionStock.management.service.TankService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/tanks")
public class TankController {
    
    @Autowired
    private TankService tankService;
    
    @PostMapping
    public ResponseEntity<TankResponse> create(@RequestBody TankRequest dto) {
        TankResponse createdTank = tankService.create(dto);
        return new ResponseEntity<>(createdTank, HttpStatus.CREATED);
    }
    
    @PutMapping("/{id}")
    public ResponseEntity<TankResponse> update(@PathVariable Long id, @RequestBody TankRequest dto) {
        TankResponse updatedTank = tankService.update(id, dto);
        return ResponseEntity.ok(updatedTank);
    }
    
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        tankService.delete(id);
        return ResponseEntity.noContent().build();
    }
    
    @GetMapping("/{id}")
    public ResponseEntity<TankResponse> get(@PathVariable Long id) {
        TankResponse tank = tankService.get(id);
        return ResponseEntity.ok(tank);
    }
    
    @GetMapping
    public ResponseEntity<List<TankResponse>> getAll() {
        List<TankResponse> tanks = tankService.getAll();
        return ResponseEntity.ok(tanks);
    }

    @GetMapping("/page")
    public ResponseEntity<PageResponse<TankPageResponse>> getAllPaginated(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "1") int size) {
        // Chaque page contient exactement 1 tank par défaut
        PageResponse<TankPageResponse> tanks = tankService.listPaginated(page, size);
        return ResponseEntity.ok(tanks);
    }
    
    @GetMapping("/{id}/stats")
    public ResponseEntity<TankStats> getStats(@PathVariable Long id) {
        TankStats stats = tankService.getStats(id);
        return ResponseEntity.ok(stats);
    }
}
