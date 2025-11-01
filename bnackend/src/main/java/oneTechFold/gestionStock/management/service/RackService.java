package oneTechFold.gestionStock.management.service;

import oneTechFold.gestionStock.management.dto.RackDTO.RackRequest;
import oneTechFold.gestionStock.management.dto.RackDTO.RackResponse;

import java.util.List;

public interface RackService {
    
    // ===== MÉTHODES CRUD DE BASE =====
    
    RackResponse create(RackRequest dto);
    
    RackResponse getById(Long id);
    
    RackResponse update(Long id, RackRequest dto);
    
    void delete(Long id);
    
    List<RackResponse> getAll();
    

}
