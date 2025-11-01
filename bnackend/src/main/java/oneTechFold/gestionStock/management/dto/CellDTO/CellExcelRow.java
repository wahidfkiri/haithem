package oneTechFold.gestionStock.management.dto.CellDTO;

import lombok.Data;
import oneTechFold.gestionStock.management.enums.CellState;

@Data
public class CellExcelRow {
    private String identifiant;
    private String name;
    private Integer position;
    private CellState statut;
    private String typeCellulaire;
    private Float nbCellules;
    private Float nbEchantillon;
    private String motsCles;
    private String dateCongelation;
    private String dateExpiration;
    private String proprietaire;
    private String reservePar;
    private String reserverName;
    private String commentaire;
}
