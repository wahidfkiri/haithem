package oneTechFold.gestionStock.auth.mapper;

import oneTechFold.gestionStock.auth.dto.RoleRequest;
import oneTechFold.gestionStock.auth.dto.RoleResponse;
import oneTechFold.gestionStock.auth.entity.Role;

public interface RoleMapper {
    
    Role toEntity(RoleRequest request);
    RoleResponse toResponse(Role role);
}
