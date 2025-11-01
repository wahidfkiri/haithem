package oneTechFold.gestionStock.management.controller;

import oneTechFold.gestionStock.management.dto.RackDTO.RackRequest;
import oneTechFold.gestionStock.management.dto.RackDTO.RackResponse;
import oneTechFold.gestionStock.management.service.RackService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/racks")
public class RackController {
    
    @Autowired
    private RackService rackService;
    
    // ===== ENDPOINTS CRUD DE BASE =====
    
    @PostMapping
    public ResponseEntity<RackResponse> createRack(@RequestBody RackRequest request) {
        RackResponse response = rackService.create(request);
        return new ResponseEntity<>(response, HttpStatus.CREATED);
    }
    
    @GetMapping("/{id}")
    public ResponseEntity<RackResponse> getRackById(@PathVariable Long id) {
        RackResponse response = rackService.getById(id);
        return ResponseEntity.ok(response);
    }
    
    @PutMapping("/{id}")
    public ResponseEntity<RackResponse> updateRack(@PathVariable Long id, @RequestBody RackRequest request) {
        RackResponse response = rackService.update(id, request);
        return ResponseEntity.ok(response);
    }
    
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteRack(@PathVariable Long id) {
        rackService.delete(id);
        return ResponseEntity.noContent().build();
    }
    
    @GetMapping
    public ResponseEntity<List<RackResponse>> getAllRacks() {
        List<RackResponse> response = rackService.getAll();
        return ResponseEntity.ok(response);
    }
    

}
