package oneTechFold.gestionStock.auth.mapper;

import oneTechFold.gestionStock.auth.dto.RoleRequest;
import oneTechFold.gestionStock.auth.dto.RoleResponse;
import oneTechFold.gestionStock.auth.entity.Role;
import org.springframework.stereotype.Component;

@Component
public class RoleMapperImpl implements RoleMapper {

    @Override
    public RoleResponse toResponse(Role role) {
        if (role == null) {
            return null;
        }
        return RoleResponse.builder()
            .id(role.getId())
            .name(role.getName())
            .description(role.getDescription())
            .permissions(role.getPermissions())
            .build();
    }

    @Override
    public Role toEntity(RoleRequest request) {
        if (request == null) {
            return null;
        }
        return Role.builder()
            .name(request.getName())
            .description(request.getDescription())
            .permissions(request.getPermissions())
            .build();
    }
}
