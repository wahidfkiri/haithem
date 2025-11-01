package oneTechFold.gestionStock.management.dto.CellDTO;

import lombok.Builder;
import lombok.Data;

import java.util.List;

@Data
@Builder
public class CellExcelImportResponse {
    private Long boxId;
    private int totalRows;
    private int successCount;
    private int errorCount;
    private List<String> errors;
    private String message;
}
