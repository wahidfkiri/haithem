package oneTechFold.gestionStock.management.service;

import oneTechFold.gestionStock.management.dto.BoxDTO.BoxRequest;
import oneTechFold.gestionStock.management.dto.BoxDTO.BoxResponse;
import oneTechFold.gestionStock.management.dto.CellDTO.CellRequest;
import oneTechFold.gestionStock.management.entity.Box;
import oneTechFold.gestionStock.management.entity.Cell;
import oneTechFold.gestionStock.management.entity.Rack;
import oneTechFold.gestionStock.management.enums.CellState;
import oneTechFold.gestionStock.management.mapper.BoxMapper;
import oneTechFold.gestionStock.management.repository.BoxRepository;
import oneTechFold.gestionStock.management.repository.RackRepository;
import oneTechFold.gestionStock.management.service.cellService.CellService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import jakarta.transaction.Transactional;

import java.util.List;
import java.util.stream.Collectors;
import oneTechFold.gestionStock.exception.InvalidRequestException;
import oneTechFold.gestionStock.exception.ResourceNotFoundException;
import oneTechFold.gestionStock.management.repository.CellRepository;
import com.opencsv.CSVWriter;
import java.io.StringWriter;
import java.nio.charset.StandardCharsets;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import java.io.ByteArrayOutputStream;

@Service
public class BoxServiceImpl implements BoxService {
    @Autowired
    private BoxRepository boxRepository;
    @Autowired
    private RackRepository rackRepository;
    @Autowired
    private BoxMapper boxMapper;
    @Autowired
    private CellService cellService;
    @Autowired
    private CellRepository cellRepository;


    @Override
    @Transactional
    public BoxResponse create(BoxRequest dto) {
        // Vérifier que le rack est obligatoire et existe
        if (dto.getRackId() == null) {
            throw new InvalidRequestException("Cannot create box: Rack ID is required");
        }
        
        Rack rack = rackRepository.findById(dto.getRackId())
                .orElseThrow(() -> new RuntimeException("Cannot create box: Rack not found with id: " + dto.getRackId()));
        
        // Utiliser le mapper pour créer l'entité
        Box box = boxMapper.toEntity(dto);
        // Ajouter manuellement la relation rack
        box.setRack(rack);
        
        Box savedBox = boxRepository.save(box);
        
        // Créer automatiquement les cellules pour la box avec rowCount et cols
        createCellsForBox(savedBox);
        
        return boxMapper.toDto(savedBox);
    }
    
    /**
     * Crée automatiquement les cellules pour une box
     * @param box La box pour laquelle créer les cellules
     */
    private void createCellsForBox(Box box) {
        for (int row = 1; row <= box.getRowCount(); row++) {
            for (int col = 1; col <= box.getCols(); col++) {
                CellRequest cellRequest = CellRequest.builder()
                        .row(row)
                        .col(col)
                        .state(CellState.EMPTY)
                        .boxId(box.getId())
                        .cellTypeId(null)  // cellTypeId null
                        .cellDetailId(null) // cellDetailId null
                        .build();
                
                cellService.create(cellRequest);
            }
        }
    }
    
    @Override
    public BoxResponse getById(Long id) {
        Box box = boxRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Box not found with id: " + id));
        return boxMapper.toDto(box);
    }
    
    @Override
    public BoxResponse update(Long id, BoxRequest dto) {
        Box existingBox = boxRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Box not found with id: " + id));
        
        // Vérifier que le rack est obligatoire et existe
        if (dto.getRackId() == null) {
            throw new InvalidRequestException("Cannot update box: Rack ID is required");
        }
        
        Rack rack = rackRepository.findById(dto.getRackId())
                .orElseThrow(() -> new RuntimeException("Cannot update box: Rack not found with id: " + dto.getRackId()));
        
        // Utiliser le mapper pour créer une nouvelle entité avec les données du DTO
        Box updatedBoxData = boxMapper.toEntity(dto);
        
        // Mettre à jour les champs de l'entité existante (rowCount et cols ne peuvent pas être modifiés)
        existingBox.setName(updatedBoxData.getName());
        // existingBox.setRowCount(updatedBoxData.getRowCount()); // Non modifiable
        // existingBox.setCols(updatedBoxData.getCols()); // Non modifiable
        existingBox.setDescription(updatedBoxData.getDescription());
        existingBox.setRack(rack);
        
        Box savedBox = boxRepository.save(existingBox);
        return boxMapper.toDto(savedBox);
    }
    
    @Override
    @Transactional
    public void delete(Long id) {
        if (!boxRepository.existsById(id)) {
            throw new ResourceNotFoundException("Box not found with id: " + id);
        }
        
        try {
            // 1. Récupérer toutes les cellules liées à la box
            List<Cell> cells = cellRepository.findByBoxId(id);
            
            // 2. Pour chaque cellule, supprimer le contenu (cellDetail et cellType), puis supprimer la cellule
            for (Cell cell : cells) {
                try {
                    cellService.deleteContentById(cell.getId());
                    cellService.delete(cell.getId());
                } catch (Exception e) {
                    // Log l'erreur mais continue avec les autres cellules
                    System.err.println("Erreur lors de la suppression de la cellule " + cell.getId() + ": " + e.getMessage());
                }
            }
            
            // 3. Supprimer la box (soft delete)
            boxRepository.deleteById(id);
            
        } catch (Exception e) {
            // Log l'erreur complète pour le débogage
            System.err.println("Erreur lors de la suppression de la box " + id + ": " + e.getMessage());
            e.printStackTrace();
            throw new RuntimeException("Erreur lors de la suppression de la box: " + e.getMessage(), e);
        }
    }
    
    @Override
    public List<BoxResponse> getAll() {
        List<Box> boxes = boxRepository.findAll();
        return boxes.stream()
                .map(boxMapper::toDto)
                .collect(Collectors.toList());
    }
    
    @Override
    public byte[] exportCellsCsv(Long boxId) {
        boxRepository.findById(boxId)
                .orElseThrow(() -> new ResourceNotFoundException("Box not found with id: " + boxId));

        List<Cell> cells = cellRepository.findByBoxId(boxId);
        // Filtrer les cellules full ou reserved
        List<Cell> filteredCells = cells.stream()
                .filter(cell -> cell.getState() == CellState.FULL || cell.getState() == CellState.RESERVED)
                .collect(Collectors.toList());
        StringWriter stringWriter = new StringWriter();
        CSVWriter csvWriter = new CSVWriter(stringWriter);
        // Entête
        csvWriter.writeNext(new String[]{
                "Identifiant",
                "Row",
                "Col",
                "Name",
                "MotCle",
                "Type de cellule",
                "DateFrozen",
                "ExpiryDate",
                "NbEchantillons",
                "Proprietaire",
                "State",
                "Reserver Name"
        });
        for (Cell cell : filteredCells) {
            String motCle = cell.getCellDetail() != null ? cell.getCellDetail().getMotCle() : "";
            String dateFrozen = cell.getCellDetail() != null && cell.getCellDetail().getDateFrozen() != null ? cell.getCellDetail().getDateFrozen().toString() : "";
            String expiryDate = cell.getCellDetail() != null && cell.getCellDetail().getExpiryDate() != null ? cell.getCellDetail().getExpiryDate().toString() : "";
            String nbEchantillons = cell.getCellDetail() != null && cell.getCellDetail().getNbEchantillons() != null ? cell.getCellDetail().getNbEchantillons().toString() : "";
            String identifiant = cell.getCellDetail() != null && cell.getCellDetail().getIdentifiant() != null ? cell.getCellDetail().getIdentifiant() : "";
            String proprietaire = cell.getCellDetail() != null ? cell.getCellDetail().getProprietaire() : "";
            String cellTypeName = cell.getCellType() != null ? cell.getCellType().getName() : "";
            String cellState = cell.getState() != null ? cell.getState().toString() : "";
            String reserverName = cell.getReserverName() != null ? cell.getReserverName() : "";
            csvWriter.writeNext(new String[]{
                    identifiant,
                    String.valueOf(cell.getRow()),
                    String.valueOf(cell.getCol()),
                    cell.getName() != null ? cell.getName() : "",
                    motCle,
                    cellTypeName,
                    dateFrozen,
                    expiryDate,
                    nbEchantillons,
                    proprietaire,
                    cellState,
                    reserverName
            });
        }
        try {
            csvWriter.close();
        } catch (Exception e) {
            // ignore
        }
        return stringWriter.toString().getBytes(StandardCharsets.UTF_8);
    }

    @Override
    public byte[] exportCellsExcel(Long boxId) {
        boxRepository.findById(boxId)
                .orElseThrow(() -> new ResourceNotFoundException("Box not found with id: " + boxId));
        List<Cell> cells = cellRepository.findByBoxId(boxId);
        List<Cell> filteredCells = cells.stream()
                .filter(cell -> cell.getState() == CellState.FULL || cell.getState() == CellState.RESERVED)
                .collect(Collectors.toList());
        try (Workbook workbook = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet("Cells");
            // Header
            Row headerRow = sheet.createRow(0);
            String[] headers = {
                "Identifiant",
                "Row",
                "Col",
                "Name",
                "MotCle",
                "Type de cellule",
                "DateFrozen",
                "ExpiryDate",
                "NbEchantillons",
                "Proprietaire",
                "State",
                "Reserver Name"
            };
            for (int i = 0; i < headers.length; i++) {
                headerRow.createCell(i).setCellValue(headers[i]);
            }
            int rowIdx = 1;
            for (Cell cell : filteredCells) {
                Row row = sheet.createRow(rowIdx++);
                String motCle = cell.getCellDetail() != null ? cell.getCellDetail().getMotCle() : "";
                String dateFrozen = cell.getCellDetail() != null && cell.getCellDetail().getDateFrozen() != null ? cell.getCellDetail().getDateFrozen().toString() : "";
                String expiryDate = cell.getCellDetail() != null && cell.getCellDetail().getExpiryDate() != null ? cell.getCellDetail().getExpiryDate().toString() : "";
                String nbEchantillons = cell.getCellDetail() != null && cell.getCellDetail().getNbEchantillons() != null ? cell.getCellDetail().getNbEchantillons().toString() : "";
                String identifiant = cell.getCellDetail() != null && cell.getCellDetail().getIdentifiant() != null ? cell.getCellDetail().getIdentifiant() : "";
                String proprietaire = cell.getCellDetail() != null ? cell.getCellDetail().getProprietaire() : "";
                String cellTypeName = cell.getCellType() != null ? cell.getCellType().getName() : "";
                String cellState = cell.getState() != null ? cell.getState().toString() : "";
                String reserverName = cell.getReserverName() != null ? cell.getReserverName() : "";
                row.createCell(0).setCellValue(identifiant);
                row.createCell(1).setCellValue(cell.getRow());
                row.createCell(2).setCellValue(cell.getCol());
                row.createCell(3).setCellValue(cell.getName() != null ? cell.getName() : "");
                row.createCell(4).setCellValue(motCle);
                row.createCell(5).setCellValue(cellTypeName);
                row.createCell(6).setCellValue(dateFrozen);
                row.createCell(7).setCellValue(expiryDate);
                row.createCell(8).setCellValue(nbEchantillons);
                row.createCell(9).setCellValue(proprietaire);
                row.createCell(10).setCellValue(cellState);
                row.createCell(11).setCellValue(reserverName);
            }
            workbook.write(out);
            return out.toByteArray();
        } catch (Exception e) {
            throw new RuntimeException("Failed to export Excel", e);
        }
    }
}
