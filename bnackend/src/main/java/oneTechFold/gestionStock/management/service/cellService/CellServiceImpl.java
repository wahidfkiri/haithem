package oneTechFold.gestionStock.management.service.cellService;

import lombok.RequiredArgsConstructor;
import oneTechFold.gestionStock.management.dto.CellDTO.CellRequest;
import oneTechFold.gestionStock.management.dto.CellDTO.CellResponse;
import oneTechFold.gestionStock.management.dto.CellDTO.CellMultipleRequest;
import oneTechFold.gestionStock.management.dto.CellDTO.CellMultipleResponse;
import oneTechFold.gestionStock.management.dto.CellDTO.CellPosition;
import oneTechFold.gestionStock.management.dto.CellDTO.CellExcelImportResponse;
import oneTechFold.gestionStock.management.dto.CellDTO.CellExcelRow;
import oneTechFold.gestionStock.management.dto.Historique.ArchiveDto;
import oneTechFold.gestionStock.management.dto.Historique.HistoriqueDto;
import oneTechFold.gestionStock.management.dto.Historique.HistoriqueResponse;
import oneTechFold.gestionStock.management.entity.*;
import oneTechFold.gestionStock.management.entity.Cell;
import oneTechFold.gestionStock.management.entity.CellType;
import oneTechFold.gestionStock.management.enums.CellState;
import oneTechFold.gestionStock.management.mapper.CellMapper;
import oneTechFold.gestionStock.management.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.ArrayList;
import java.util.stream.Collectors;
import java.io.IOException;
import java.io.InputStream;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.web.multipart.MultipartFile;
import oneTechFold.gestionStock.exception.InvalidRequestException;
import oneTechFold.gestionStock.exception.ResourceNotFoundException;

@Service
@RequiredArgsConstructor
public class CellServiceImpl implements CellService {

    private final CellRepository cellRepository;
    private final BoxRepository boxRepository;
    private final CellTypeRepository cellTypeRepository;
    private final CellDetailRepository cellDetailRepository;
    private final ArchiveCellRepository archiveCellRepository;


    @Autowired
    private CellMapper cellMapper;

    @Override
    public CellResponse create(CellRequest dto) {
        // Vérifier que la box est obligatoire et existe
        if (dto.getBoxId() == null) {
            throw new InvalidRequestException("Cannot create cell: Box ID is required");
        }

        Box box = boxRepository.findById(dto.getBoxId())
                .orElseThrow(() -> new RuntimeException("Cannot create cell: Box not found with id: " + dto.getBoxId()));

        // Vérifier que le cellType existe s'il est fourni (optionnel)
        CellType cellType = null;
        if (dto.getCellTypeId() != null) {
            cellType = cellTypeRepository.findById(dto.getCellTypeId())
                    .orElseThrow(() -> new RuntimeException("Cannot create cell: CellType not found with id: " + dto.getCellTypeId()));
        }

        // Vérifier que le cellDetail existe s'il est fourni (optionnel)
        CellDetail cellDetail = null;
        if (dto.getCellDetailId() != null) {
            cellDetail = cellDetailRepository.findById(dto.getCellDetailId())
                    .orElseThrow(() -> new RuntimeException("Cannot create cell: CellDetail not found with id: " + dto.getCellDetailId()));
        }

        // Utiliser le mapper pour créer l'entité
        Cell cell = cellMapper.toEntity(dto);
        // Ajouter manuellement les relations
        cell.setBox(box);
        if (cellType != null) {
            cell.setCellType(cellType);
        }
        if (cellDetail != null) {
            cell.setCellDetail(cellDetail);
        }
    // createdBy is handled by JPA auditing

        Cell savedCell = cellRepository.save(cell);
        return cellMapper.toDto(savedCell);
    }

    @Override
    public CellResponse getById(Long id) {
        Cell cell = cellRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Cell not found with id: " + id));
        return cellMapper.toDto(cell);
    }

    @Override
    public CellResponse update(Long id, CellRequest dto) {
        Cell existingCell = cellRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Cell not found with id: " + id));

        // Vérifier que la box est obligatoire et existe
        if (dto.getBoxId() == null) {
            throw new InvalidRequestException("Cannot update cell: Box ID is required");
        }
        if (dto.getCellTypeId() == null) {
            throw new InvalidRequestException("Cannot update cell: CellType ID is required");
        }
        if (dto.getCellDetailId() == null) {
            throw new InvalidRequestException("Cannot update cell: CellDetail ID is required");
        }

        Box box = boxRepository.findById(dto.getBoxId())
                .orElseThrow(() -> new ResourceNotFoundException("Cannot update cell: Box not found with id: " + dto.getBoxId()));

        // Vérifier que le cellType existe s'il est fourni (optionnel)
        CellType cellType = cellTypeRepository.findById(dto.getCellTypeId())
                .orElseThrow(() -> new ResourceNotFoundException("Cannot update cell: CellType not found with id: " + dto.getCellTypeId()));
        // Vérifier que le cellDetail existe s'il est fourni (optionnel)
        CellDetail cellDetail = cellDetailRepository.findById(dto.getCellDetailId())
                .orElseThrow(() -> new ResourceNotFoundException("Cannot update cell: CellDetail not found with id: " + dto.getCellDetailId()));

        // Utiliser le mapper pour créer une nouvelle entité avec les données du DTO
        Cell updatedCellData = cellMapper.toEntity(dto);
        // Mettre à jour les champs de l'entité existante
        existingCell.setName(updatedCellData.getName());
        existingCell.setState(updatedCellData.getState());
        existingCell.setBox(box);
        existingCell.setCellType(cellType);
        existingCell.setCellDetail(cellDetail);
        if (updatedCellData.getState() == CellState.RESERVED) {
            existingCell.setReserverName(updatedCellData.getReserverName());
        } else {
            existingCell.setReserverName(null);
        }
    // createdBy is handled by JPA auditing
        Cell savedCell = cellRepository.save(existingCell);
        // Propagate audit info to CellDetail (updateAt/updateBy)
        
        return cellMapper.toDto(savedCell);
    }

    @Override
    @Transactional
    public void delete(Long id) {
        if (!cellRepository.existsById(id)) {
            throw new ResourceNotFoundException("Cell not found with id: " + id);
        }

        try {
            cellRepository.deleteById(id);
        } catch (Exception e) {
            System.err.println("Erreur lors de la suppression de la cellule " + id + ": " + e.getMessage());
            e.printStackTrace();
            throw new RuntimeException("Erreur lors de la suppression de la cellule: " + e.getMessage(), e);
        }
    }

    @Override
    public List<CellResponse> getAll() {
        List<Cell> cells = cellRepository.findAll();
        return cells.stream()
                .map(cellMapper::toDto)
                .collect(Collectors.toList());
    }

    @Override
    public List<CellResponse> getALLDeletedAndNotDeleted(){
        List<Cell> cells = cellRepository.findAllIncludingDeleted();
        return cells.stream()
                .map(cellMapper::toDto)
                .collect(Collectors.toList());
    }

    @Override
    public List<CellResponse> getALLDeleted() {
//        List<Cell> cells = cellRepository.findAll();
//
//        List<Cell> filtered = cells.stream()
//                .filter(c -> c.getName() != null && c.getState() == CellState.EMPTY)
//                .toList();

        return archiveCellRepository.findAll().stream().map(archiveCell -> {
            Cell cell = archiveCell.getCell();
            cell.setCellDetail(archiveCell.getCellDetail());
            CellResponse response=cellMapper.toDto(cell);
            response.setState(CellState.DELETED);
            response.setTauxDeViabilite(archiveCell.getTauxDeViabilite());
            return response;
        }).toList();

    }

    // ===== MÉTHODES SPÉCIFIQUES =====

    @Override
    public CellResponse getByRowAndCol(Integer row, Integer col) {
        if (row == null || col == null) {
            throw new InvalidRequestException("Row and column cannot be null");
        }

        Cell cell = cellRepository.findByRowAndCol(row, col)
                .orElseThrow(() -> new ResourceNotFoundException("Cell not found at row: " + row + ", col: " + col));

        return cellMapper.toDto(cell);
    }

    @Override
    public CellResponse updateByRowAndCol(Integer row, Integer col, Long boxId, CellRequest dto) {
        if (row == null || col == null || boxId == null) {
            throw new InvalidRequestException("Row, column and boxId cannot be null");
        }
        if (dto.getCellTypeId() == null) {
            throw new InvalidRequestException("Cannot update cell: CellType ID is required");
        }
        if (dto.getCellDetailId() == null) {
            throw new InvalidRequestException("Cannot update cell: CellDetail ID is required");
        }

        // Vérifier que la box existe
        Box box = boxRepository.findById(boxId)
                .orElseThrow(() -> new ResourceNotFoundException("Cannot update cell: Box not found with id: " + boxId));

        // Vérifier que le cellType existe s'il est fourni (optionnel)
        CellType cellType = cellTypeRepository.findById(dto.getCellTypeId())
                .orElseThrow(() -> new ResourceNotFoundException("Cannot update cell: CellType not found with id: " + dto.getCellTypeId()));
        // Vérifier que le cellDetail existe s'il est fourni (optionnel)
        CellDetail cellDetail = cellDetailRepository.findById(dto.getCellDetailId())
                .orElseThrow(() -> new ResourceNotFoundException("Cannot update cell: CellDetail not found with id: " + dto.getCellDetailId()));

        // Trouver la cellule par ses coordonnées et son boxId
        Cell existingCell = cellRepository.findByRowAndColAndBoxId(row, col, boxId)
                .orElseThrow(() -> new ResourceNotFoundException("Cell not found at row: " + row + ", col: " + col + " in box: " + boxId));

        // Utiliser le mapper pour créer une nouvelle entité avec les données du DTO
        Cell updatedCellData = cellMapper.toEntity(dto);

        // Mettre à jour les champs de l'entité existante
        existingCell.setName(updatedCellData.getName());
        existingCell.setState(updatedCellData.getState());
        existingCell.setBox(box);
        existingCell.setCellType(cellType);
        existingCell.setCellDetail(cellDetail);
        existingCell.setReservedBy(updatedCellData.getReservedBy());
        if (updatedCellData.getState() == CellState.RESERVED) {
            existingCell.setReserverName(updatedCellData.getReserverName());
            Cell savedCell = cellRepository.save(existingCell);
            syncDetailAuditFromCell(savedCell);
            return cellMapper.toDto(savedCell);
        } else {
            existingCell.setReserverName(null);
        }
    // createdBy is handled by JPA auditing
        Cell savedCell = cellRepository.save(existingCell);
        return cellMapper.toDto(savedCell);
    }

    @Override
    @Transactional
    public void deleteContentById(Long cellId) {
        // 1. Vérifier si la Cell existe
        Cell cell = cellRepository.findById(cellId)
                .orElseThrow(() -> new ResourceNotFoundException("Cell not found with id: " + cellId));
        // 2. Récupérer le CellDetail associé
        CellDetail cellDetail = cell.getCellDetail();
        // 3. Supprimer le contenu de la Cell (cellDetail et cellType)
        cell.setCellDetail(null);
        cell.setCellType(null);
        cell.setState(CellState.EMPTY);
    cellRepository.save(cell);
        // 4. Vérifier si ce CellDetail est encore lié à une autre Cell
        if (cellDetail != null) {
            long count = cellRepository.countByCellDetailsId(cellDetail.getId());
            if (count == 0) {
                // 5. Supprimer le CellDetail s'il n'est plus utilisé
                cellDetailRepository.deleteById(cellDetail.getId());
            }
        }
    }

    @Override
    public void deleteContentByRowAndCol(Integer row, Integer col, Long boxId, Float tauxDeViabilite) {
        // 1. Vérifier les paramètres
        if (row == null || col == null || boxId == null) {
            throw new InvalidRequestException("Row, column and boxId cannot be null");
        }
        if (tauxDeViabilite == null || tauxDeViabilite < 0f || tauxDeViabilite > 100f) {
            throw new InvalidRequestException("tauxDeViabilite must be between 0 and 100");
        }
        // 2. Trouver la cellule par ses coordonnées et son boxId
        Cell cell = cellRepository.findByRowAndColAndBoxId(row, col, boxId)
                .orElseThrow(() -> new ResourceNotFoundException("Cell not found at row: " + row + ", col: " + col + " in box: " + boxId));
        // 3. Récupérer le CellDetail associé
        CellDetail cellDetail = cell.getCellDetail();
        // 4. Supprimer le contenu de la Cell (cellDetail et cellType)
        cell.setCellDetail(null);
        cell.setCellType(null);
        cell.setState(CellState.EMPTY);
        cellRepository.save(cell);
        // 5. Vérifier si ce CellDetail est encore lié à une autre Cell
        if (cellDetail != null) {
            long count = cellRepository.countByCellDetailsId(cellDetail.getId());
            if (count == 0) {
                // 6. Supprimer le CellDetail s'il n'est plus utilisé
                cellDetailRepository.deleteById(cellDetail.getId());
            }
        }
    ArchiveCell archiveCell = ArchiveCell.builder()
        .tauxDeViabilite(tauxDeViabilite)
            .cell(cell)
            .cellDetail(cellDetail)
            .build();

        archiveCellRepository.saveAndFlush(archiveCell);
    }

    @Override
    public CellMultipleResponse updateMultiple(CellMultipleRequest dto) {
        // Vérifier les IDs obligatoires
        if (dto.getBoxId() == null || dto.getCellTypeId() == null || dto.getCellDetailId() == null) {
            throw new InvalidRequestException("boxId, cellTypeId et cellDetailId sont obligatoires");
        }
        boxRepository.findById(dto.getBoxId())
                .orElseThrow(() -> new ResourceNotFoundException("Box not found with id: " + dto.getBoxId()));
        CellType cellType = cellTypeRepository.findById(dto.getCellTypeId())
                .orElseThrow(() -> new ResourceNotFoundException("CellType not found with id: " + dto.getCellTypeId()));
        CellDetail cellDetail = cellDetailRepository.findById(dto.getCellDetailId())
                .orElseThrow(() -> new ResourceNotFoundException("CellDetail not found with id: " + dto.getCellDetailId()));
        // Pour chaque position, créer ou mettre à jour la cellule
        for (CellPosition pos : dto.getPositions()) {
            Cell cell = cellRepository.findByRowAndColAndBoxId(pos.getRow(), pos.getCol(), dto.getBoxId())
                    .orElse(null);
            if (cell == null) {
                throw new ResourceNotFoundException("Cell not found at row: " + pos.getRow() + ", col: " + pos.getCol() + ", boxId: " + dto.getBoxId());
            } else {
                // Mettre à jour la cellule existante
                cell.setState(dto.getState());
                cell.setName(dto.getName());
                cell.setCellType(cellType);
                cell.setCellDetail(cellDetail);
                cell.setReserverName(dto.getState() == CellState.RESERVED ? dto.getReserverName() : null);
                cellRepository.save(cell);
            }
        }
        // Retourner la réponse
        return CellMultipleResponse.builder()
                .state(dto.getState())
                .boxId(dto.getBoxId())
                .cellTypeId(dto.getCellTypeId())
                .cellDetailId(dto.getCellDetailId())
                .reserverName(dto.getReserverName())
                .name(dto.getName())
                .positions(dto.getPositions())
                .build();
    }



    @Override
    public CellExcelImportResponse updateMultipleFromExcel(MultipartFile file, Long boxId) {
        // Vérifier que la box existe
        Box box = boxRepository.findById(boxId)
                .orElseThrow(() -> new ResourceNotFoundException("Box not found with id: " + boxId));

        List<String> errors = new ArrayList<>();
        int successCount = 0;
        int totalRows = 0;

        try (InputStream inputStream = file.getInputStream();
             Workbook workbook = new XSSFWorkbook(inputStream)) {

            Sheet sheet = workbook.getSheetAt(0);
            totalRows = sheet.getPhysicalNumberOfRows() - 1; // Exclure l'en-tête

            // Parcourir chaque ligne (en commençant par la ligne 1 pour ignorer l'en-tête)
            for (int i = 1; i <= sheet.getLastRowNum(); i++) {
                Row row = sheet.getRow(i);
                if (row == null) continue;

                try {
                    CellExcelRow excelRow = parseExcelRow(row, box);
                    if (excelRow != null) {
                        // Calculer row et col à partir de la position et de la taille de la box
                        int[] coordinates = calculateRowColFromPosition(excelRow.getPosition(), box.getRowCount(), box.getCols());
                        int rowNum = coordinates[0];
                        int colNum = coordinates[1];

                        // Mettre à jour la cellule
                        updateCellFromExcelRow(rowNum, colNum, boxId, excelRow);
                        successCount++;
                    }
                } catch (Exception e) {
                    errors.add("Ligne " + (i + 1) + ": " + e.getMessage());
                }
            }

        } catch (IOException e) {
            throw new InvalidRequestException("Erreur lors de la lecture du fichier Excel: " + e.getMessage());
        }

        String message = String.format("Import terminé. %d lignes traitées, %d succès, %d erreurs",
                totalRows, successCount, errors.size());

        return CellExcelImportResponse.builder()
                .boxId(boxId)
                .totalRows(totalRows)
                .successCount(successCount)
                .errorCount(errors.size())
                .errors(errors)
                .message(message)
                .build();
    }

    private CellExcelRow parseExcelRow(Row row, Box box) {
        CellExcelRow excelRow = new CellExcelRow();

        // Lire chaque colonne selon l'ordre spécifié
        excelRow.setIdentifiant(getCellValueAsString(row.getCell(0)));
        excelRow.setPosition(getCellValueAsInteger(row.getCell(1)));
        excelRow.setName(getCellValueAsString(row.getCell(2)));
        excelRow.setStatut(parseCellState(getCellValueAsString(row.getCell(3))));
        excelRow.setTypeCellulaire(getCellValueAsString(row.getCell(4)));
        excelRow.setNbCellules(getCellValueAsFloat(row.getCell(5)));
        excelRow.setNbEchantillon(getCellValueAsFloat(row.getCell(6)));
        excelRow.setMotsCles(getCellValueAsString(row.getCell(7)));
        excelRow.setDateCongelation(getCellValueAsString(row.getCell(8)));
        excelRow.setDateExpiration(getCellValueAsString(row.getCell(9)));
    excelRow.setProprietaire(getCellValueAsString(row.getCell(10)));
    excelRow.setReservePar(getCellValueAsString(row.getCell(11))); // L: Réservé par (login/mail)
    excelRow.setReserverName(getCellValueAsString(row.getCell(12))); // M: Personne ayant effectué la réservation (nom affiché)
    excelRow.setCommentaire(getCellValueAsString(row.getCell(14)));  // O: Commentaire


        // Si toutes les colonnes (sauf position) sont nulles / vides ET position null -> ligne vide => on ignore
        boolean allEmpty =
                excelRow.getIdentifiant() == null &&
                        excelRow.getName() == null &&
                        excelRow.getTypeCellulaire() == null &&
                        excelRow.getNbCellules() == null &&
                        excelRow.getNbEchantillon() == null &&
                        excelRow.getMotsCles() == null &&
                        excelRow.getDateCongelation() == null &&
                        excelRow.getDateExpiration() == null &&
                        excelRow.getProprietaire() == null &&
                        excelRow.getReservePar() == null &&
                        excelRow.getReserverName() == null &&
                        excelRow.getCommentaire() == null &&
                        excelRow.getStatut() == null;
        if (excelRow.getPosition() == null && allEmpty) {
            return null; // ligne totalement vide => pas d'erreur
        }

        // Champs obligatoires minimal : position pour localiser la cellule
        if (excelRow.getPosition() == null) {
            throw new RuntimeException("Position manquante ou invalide (colonne 2)");
        }
        // identifiant facultatif, mais si chaîne vide -> null
        if (excelRow.getIdentifiant() != null && excelRow.getIdentifiant().isBlank()) {
            excelRow.setIdentifiant(null);
        }
        // Type cellulaire: si vide -> valeur par défaut
        if (excelRow.getTypeCellulaire() == null || excelRow.getTypeCellulaire().isBlank()) {
            excelRow.setTypeCellulaire("-");
        }
        return excelRow;
    }

    private int[] calculateRowColFromPosition(int position, int boxRows, int boxCols) {
        // Calculer row et col à partir de la position
        // Position 1 = row 1, col 1
        // Position 2 = row 1, col 2
        // Position 3 = row 2, col 1
        // etc.
        int row = ((position - 1) / boxCols) + 1;
        int col = ((position - 1) % boxCols) + 1;

        if (row > boxRows || col > boxCols) {
            throw new InvalidRequestException("Position " + position + " invalide pour une box de taille " + boxRows + "x" + boxCols);
        }

        return new int[]{row, col};
    }

    private void updateCellFromExcelRow(int row, int col, Long boxId, CellExcelRow excelRow) {
        // Trouver la cellule
        Cell cell = cellRepository.findByRowAndColAndBoxId(row, col, boxId)
                .orElseThrow(() -> new ResourceNotFoundException("Cell not found at row: " + row + ", col: " + col + " in box: " + boxId));

        // Créer ou mettre à jour CellType
        CellType cellType = cellTypeRepository.findByName(excelRow.getTypeCellulaire())
                .orElseGet(() -> {
                    CellType newType = new CellType();
                    newType.setName(excelRow.getTypeCellulaire());
                    newType.setDescription("Importé depuis Excel");
                    return cellTypeRepository.save(newType);
                });

        // Vérifier si la cellule a déjà un CellDetail
        CellDetail cellDetail = cell.getCellDetail();
        
        if (cellDetail != null) {
            // Mettre à jour le CellDetail existant de cette cellule
            cellDetail.setIdentifiant(excelRow.getIdentifiant());
            cellDetail.setMotCle(excelRow.getMotsCles());
            cellDetail.setDateFrozen(parseDate(excelRow.getDateCongelation()));
            cellDetail.setExpiryDate(parseDate(excelRow.getDateExpiration()));
            cellDetail.setNbEchantillons(excelRow.getNbEchantillon());
            cellDetail.setProprietaire(excelRow.getProprietaire());
            cellDetail.setDescription(excelRow.getCommentaire());
            if (excelRow.getNbCellules() != null) {
                cellDetail.setQuantity(excelRow.getNbCellules());
            }
            cellDetail = cellDetailRepository.save(cellDetail);
        } else {
            // Créer un nouveau CellDetail pour cette cellule
            CellDetail newDetail = new CellDetail();
            newDetail.setIdentifiant(excelRow.getIdentifiant());
            newDetail.setMotCle(excelRow.getMotsCles());
            newDetail.setDateFrozen(parseDate(excelRow.getDateCongelation()));
            newDetail.setExpiryDate(parseDate(excelRow.getDateExpiration()));
            newDetail.setNbEchantillons(excelRow.getNbEchantillon());
            newDetail.setProprietaire(excelRow.getProprietaire());
            newDetail.setDescription(excelRow.getCommentaire());
            if (excelRow.getNbCellules() != null) {
                newDetail.setQuantity(excelRow.getNbCellules());
            }
            cellDetail = cellDetailRepository.save(newDetail);
        }

        // Mettre à jour la cellule
        cell.setState(excelRow.getStatut());
        cell.setName(excelRow.getName());
        cell.setCellType(cellType);
        cell.setCellDetail(cellDetail);
    // reservedBy: identifiant utilisateur (colonne L). reserverName: nom affiché (colonne M)
    cell.setReservedBy(excelRow.getReservePar());
    cell.setReserverName(excelRow.getStatut() == oneTechFold.gestionStock.management.enums.CellState.RESERVED ?
        (excelRow.getReserverName() != null ? excelRow.getReserverName() : excelRow.getReservePar())
        : null);
        cellRepository.save(cell);
    }

    private String getCellValueAsString(org.apache.poi.ss.usermodel.Cell excelCell) {
        if (excelCell == null) return null;
        switch (excelCell.getCellType()) {
            case STRING: {
                String v = excelCell.getStringCellValue();
                if (v == null) return null;
                v = v.trim();
                return v.isEmpty() ? null : v;
            }
            case NUMERIC: if (DateUtil.isCellDateFormatted(excelCell)) {
                return excelCell.getLocalDateTimeCellValue().toString(); // Java Date
            } else {
                double val = excelCell.getNumericCellValue();
                if (Math.rint(val) == val) { // entier
                    return String.valueOf((long) val);
                }
                String s = Double.toString(val);
                if (s.contains(".")) {
                    s = s.replaceAll("0+$", "").replaceAll("\\.$", "");
                }
                return s;
            }
            case BOOLEAN: return String.valueOf(excelCell.getBooleanCellValue());
            default: return null;
        }
    }

    private Integer getCellValueAsInteger(org.apache.poi.ss.usermodel.Cell excelCell) {
        if (excelCell == null) return null;
        try {
            if (excelCell.getCellType() == org.apache.poi.ss.usermodel.CellType.NUMERIC) {
                return (int) excelCell.getNumericCellValue();
            }
            if (excelCell.getCellType() == org.apache.poi.ss.usermodel.CellType.STRING) {
                String txt = excelCell.getStringCellValue();
                if (txt == null) return null;
                txt = txt.trim();
                if (txt.isEmpty()) return null;
                // Permet "12.0" ou "12" ou "12.5" (on tronque si décimal proche d'un entier)
                try {
                    if (txt.matches("[0-9]+")) {
                        return Integer.parseInt(txt);
                    }
                    if (txt.matches("[0-9]+\\.[0-9]+")) {
                        double d = Double.parseDouble(txt);
                        return (int) d;
                    }
                } catch (NumberFormatException ignored) {}
                return null; // valeur non numérique
            }
            String value = getCellValueAsString(excelCell);
            if (value == null) return null;
            value = value.trim();
            if (value.isEmpty()) return null;
            return Integer.parseInt(value);
        } catch (NumberFormatException e) {
            return null; // On ignore les valeurs invalides au lieu de faire échouer toute la ligne
        }
    }

    private Float getCellValueAsFloat(org.apache.poi.ss.usermodel.Cell excelCell) {
        if (excelCell == null) return null;
        try {
            if (excelCell.getCellType() == org.apache.poi.ss.usermodel.CellType.NUMERIC) {
                return (float) excelCell.getNumericCellValue();
            }
            if (excelCell.getCellType() == org.apache.poi.ss.usermodel.CellType.STRING) {
                String txt = excelCell.getStringCellValue();
                if (txt == null) return null;
                txt = txt.trim();
                if (txt.isEmpty()) return null;
                try {
                    return Float.parseFloat(txt);
                } catch (NumberFormatException ignored) {}
                return null;
            }
            String value = getCellValueAsString(excelCell);
            if (value == null) return null;
            value = value.trim();
            if (value.isEmpty()) return null;
            return Float.parseFloat(value);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private oneTechFold.gestionStock.management.enums.CellState parseCellState(String stateStr) {
        if (stateStr == null) return oneTechFold.gestionStock.management.enums.CellState.EMPTY;
        try {
            return oneTechFold.gestionStock.management.enums.CellState.valueOf(stateStr.toUpperCase());
        } catch (IllegalArgumentException e) {
            return oneTechFold.gestionStock.management.enums.CellState.EMPTY;
        }
    }

    private LocalDate parseDate(String dateStr) {
        if (dateStr == null || dateStr.trim().isEmpty()) return null;
        try {
            // Essayer différents formats de date
            String[] formats = {"dd/MM/yyyy", "dd-MM-yyyy", "yyyy-MM-dd", "yyyy-MM-dd'T'HH:mm"};
            for (String format : formats) {
                try {
                    return LocalDate.parse(dateStr, DateTimeFormatter.ofPattern(format));
                } catch (Exception ignored) {}
            }
            return null;
        } catch (Exception e) {
            return null;
        }
    }

    @Override
    @jakarta.transaction.Transactional
    public HistoriqueResponse getHistorique() {
        // Fetch all required data
        List<CellDetail> cellDetails = cellDetailRepository.findAll();
        List<ArchiveCell> archiveCells = archiveCellRepository.findAll();

    // Note: If needed, we can index archives by cell id for enrichment later

        List<HistoriqueDto> historiques = cellDetails.stream()
                .flatMap(cd -> cellRepository.findByCellDetailsId(cd.getId()).stream()
                        .map(cell -> {
                            // ArchiveCell ac = (cell.getId() != null) ? archiveByCellId.get(cell.getId()) : null;
                            return HistoriqueDto.builder()
                                    .createAt(cd.getCreateAt())
                                    .updateAt(cd.getUpdateAt())
                                    .createBy(cd.getCreateBy())
                                    .updateBy(cd.getUpdateBy())
                                    .path(buildPath(cell))
                                    .build();
                        }))
                .collect(Collectors.toList());

        // Build archives list
        List<ArchiveDto> archives = archiveCells.stream()
                .map(ac -> ArchiveDto.builder()
                        .deleteAt(ac.getCreateAt())
                        .deleteBy(ac.getCreateBy())
                        .path(ac.getCell() != null ? buildPath(ac.getCell()) : null)
                        .build())
                .collect(Collectors.toList());

        return HistoriqueResponse.builder()
                .historiques(historiques)
                .archives(archives)
                .build();
    }

    private String buildPath(Cell cell) {
        if (cell == null) return null;
        String tankName = null;
        String rackName = null;
        String boxName = null;

        if (cell.getBox() != null) {
            boxName = safeName(cell.getBox().getName());
            if (cell.getBox().getRack() != null) {
                rackName = safeName(cell.getBox().getRack().getName());
                if (cell.getBox().getRack().getTank() != null) {
                    tankName = safeName(cell.getBox().getRack().getTank().getName());
                }
            }
        }
        
        String position = "position " + calculatePositionFromRowCol((cell.getRow() != null ? cell.getRow() : 0) , (cell.getCol() != null ? cell.getCol() : 0) , cell.getBox().getRowCount() , cell.getBox().getCols() ) ;
        // Concatenate as: tank name + rack name + box name + cell position
        StringBuilder sb = new StringBuilder();
        if (tankName != null) sb.append(tankName);
        if (rackName != null) sb.append(sb.length() > 0 ? " / " : "").append(rackName);
        if (boxName != null) sb.append(sb.length() > 0 ? " / " : "").append(boxName);
        sb.append(sb.length() > 0 ? " / " : "").append(position);
        return sb.toString();
    }

    private int calculatePositionFromRowCol(int row, int col, int boxRows, int boxCols) {
        // Vérifs basiques
        if (boxRows <= 0 || boxCols <= 0) {
            throw new InvalidRequestException("Dimensions de box invalides: " + boxRows + "x" + boxCols);
        }
        if (row < 1 || col < 1 || row > boxRows || col > boxCols) {
            throw new InvalidRequestException(
                    "Coordonnées invalides: row=" + row + ", col=" + col +
                            " pour une box de taille " + boxRows + "x" + boxCols
            );
        }

        // Formule inverse de votre fonction : position = (row-1)*boxCols + col
        return (row - 1) * boxCols + col;
    }

    private String safeName(String s) { return s == null ? null : s;
    }

    // Synchronize updateAt/updateBy from a Cell to its CellDetail
    private void syncDetailAuditFromCell(Cell cell) {
        if (cell == null) return;
        CellDetail detail = cell.getCellDetail();
        if (detail.getUpdateAt() == null) {
            detail.setUpdateAt(cell.getUpdateAt());
            detail.setUpdateBy(cell.getUpdateBy());
            cellDetailRepository.save(detail);
            return;
        }
        if (detail.getUpdateAt() != null && cell.getUpdateAt() != null && detail.getUpdateAt().isBefore(cell.getUpdateAt())) {
            detail.setUpdateAt(cell.getUpdateAt());
            detail.setUpdateBy(cell.getUpdateBy());
            cellDetailRepository.save(detail);
        }
    }
}
