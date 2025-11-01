package oneTechFold.gestionStock.auth.mapper;

import oneTechFold.gestionStock.auth.dto.UserDto;
import oneTechFold.gestionStock.auth.entity.User;
import java.util.List;
import java.util.Optional;

public interface UserMapper {
    UserDto toDto(User user);
    List<UserDto> toDtoList(List<User> users);
    Optional<UserDto> toDtoOptional(Optional<User> userOptional);
    User toEntity(UserDto userDto);
    List<User> toEntityList(List<UserDto> userDtos);
}
