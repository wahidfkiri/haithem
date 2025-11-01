package oneTechFold.gestionStock.auth.enums;

public enum Permission {
    // User permissions
    CREATE_USER,
    UPDATE_USER,
    VIEW_USER,
    DELETE_USER,

    // Tank permissions
    CREATE_TANK,
    VIEW_TANK,
    DELETE_TANK,

    // Rack permissions
    CREATE_RACK,
    VIEW_RACK,
    DELETE_RACK,

    // Box permissions
    CREATE_BOX,
    VIEW_BOX,
    DELETE_BOX,

    // Cell permissions (details, type, cell regroupés)
    CREATE_CELL,
    UPDATE_CELL,
    VIEW_CELL,
    DELETE_CELL,
    
    // Role permissions
    CREATE_ROLE,
    UPDATE_ROLE,
    VIEW_ROLE,
    DELETE_ROLE,
}
