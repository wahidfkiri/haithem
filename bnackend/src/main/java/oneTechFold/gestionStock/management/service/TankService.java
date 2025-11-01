package oneTechFold.gestionStock.management.service;

import oneTechFold.gestionStock.management.dto.TankDTO.TankRequest;
import oneTechFold.gestionStock.management.dto.TankDTO.TankResponse;
import oneTechFold.gestionStock.management.dto.TankDTO.TankStats;
import oneTechFold.gestionStock.management.dto.PageResponse;
import oneTechFold.gestionStock.management.dto.TankDTO.TankPageResponse;

import java.util.List;

public interface TankService {
    
    TankResponse create(TankRequest dto);
    
    TankResponse update(Long id, TankRequest dto);
    
    void delete(Long id);
    
    TankResponse get(Long id);
    
    List<TankResponse> getAll();
    
    TankStats getStats(Long tankId);
    
    PageResponse<TankPageResponse> listPaginated(int page, int size);  //size toujours egale 1
}
