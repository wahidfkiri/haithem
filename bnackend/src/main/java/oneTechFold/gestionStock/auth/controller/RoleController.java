package oneTechFold.gestionStock.auth.controller;

import oneTechFold.gestionStock.auth.dto.RoleRequest;
import oneTechFold.gestionStock.auth.dto.RoleResponse;
import oneTechFold.gestionStock.auth.entity.Role;
import oneTechFold.gestionStock.auth.mapper.RoleMapper;
import oneTechFold.gestionStock.auth.service.RoleService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/roles")
@RequiredArgsConstructor

public class RoleController {

    private final RoleService roleService;
    private final RoleMapper roleMapper;

    @GetMapping
    public ResponseEntity<List<RoleResponse>> getAllRoles() {
        List<RoleResponse> roleResponses = roleService.findAllRoles().stream()
            .map(roleMapper::toResponse)
            .toList();
        return ResponseEntity.ok(roleResponses);
    }

    @GetMapping("/{id}")
    public ResponseEntity<RoleResponse> getRoleById(@PathVariable Long id) {
        return roleService.findById(id)
                .map(role -> ResponseEntity.ok(roleMapper.toResponse(role)))
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<RoleResponse> createRole(@RequestBody RoleRequest request) {
        RoleResponse response = roleService.createRole(request);
        return ResponseEntity.ok(response);
    }
    
    @PutMapping("/{id}")
    public ResponseEntity<Role> updateRole(@PathVariable Long id, @RequestParam String name, @RequestParam String description) {
        Role role = roleService.updateRole(id, name, description);
        return ResponseEntity.ok(role);
    }
    
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteRole(@PathVariable Long id) {
        roleService.deleteRole(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{roleId}/users/{userId}")
    public ResponseEntity<Void> assignRoleToUser(@PathVariable Long roleId, @PathVariable Long userId) {
        roleService.assignRoleToUser(roleId, userId);
        return ResponseEntity.ok().build();
    }

    @DeleteMapping("/{roleId}/users/{userId}")
    public ResponseEntity<Void> removeRoleFromUser(@PathVariable Long roleId, @PathVariable Long userId) {
        roleService.removeRoleFromUser(roleId, userId);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/users/{userId}/bulk-assign")
    public ResponseEntity<Void> assignRolesToUser(@PathVariable Long userId, @RequestBody List<Long> roleIds) {
        roleService.assignRolesToUser(userId, roleIds);
        return ResponseEntity.ok().build();
    }
}
