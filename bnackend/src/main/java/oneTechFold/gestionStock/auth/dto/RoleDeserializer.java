package oneTechFold.gestionStock.auth.dto;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.DeserializationContext;
import com.fasterxml.jackson.databind.JsonDeserializer;
import com.fasterxml.jackson.databind.JsonNode;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

public class RoleDeserializer extends JsonDeserializer<List<String>> {
    @Override
    public List<String> deserialize(JsonParser p, DeserializationContext ctxt) 
            throws IOException, JsonProcessingException {
        JsonNode node = p.getCodec().readTree(p);
        List<String> roles = new ArrayList<>();
        
        if (node.isArray()) {
            for (JsonNode roleNode : node) {
                roles.add(roleNode.asText());
            }
        } else {
            roles.add(node.asText());
        }
        
        return roles;
    }
}