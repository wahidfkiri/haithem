package oneTechFold.gestionStock.auth.mapper;

import oneTechFold.gestionStock.auth.dto.UserDto;
import oneTechFold.gestionStock.auth.entity.User;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Component
public class UserMapperImpl implements UserMapper {

    @Override
    public UserDto toDto(User user) {
        if (user == null) {
            return null;
        }
        
        return UserDto.builder()
            .id(user.getId())
            .name(user.getName())
            .email(user.getEmail())
            .roles(user.getRoles() != null ? user.getRoles().stream().map(r -> r.getName()).collect(java.util.stream.Collectors.toSet()) : null)
            .build();
    }

    @Override
    public List<UserDto> toDtoList(List<User> users) {
        if (users == null || users.isEmpty()) {
            return List.of();
        }
        
        return users.stream()
            .map(this::toDto)
            .collect(Collectors.toList());
    }

    @Override
    public Optional<UserDto> toDtoOptional(Optional<User> userOptional) {
        return userOptional.map(this::toDto);
    }
    
    @Override
    public User toEntity(UserDto userDto) {
        if (userDto == null) {
            return null;
        }
        
        return User.builder()
            .id(userDto.getId())
            .name(userDto.getName())
            .email(userDto.getEmail())
            // Les rôles seront gérés séparément si nécessaire
            .build();
    }
    
    @Override
    public List<User> toEntityList(List<UserDto> userDtos) {
        if (userDtos == null || userDtos.isEmpty()) {
            return List.of();
        }
        
        return userDtos.stream()
            .map(this::toEntity)
            .collect(Collectors.toList());
    }
}
