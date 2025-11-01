package oneTechFold.gestionStock.management.entity;

import java.time.LocalDate;
import java.util.List;

import jakarta.persistence.*;
import lombok.Builder;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@Entity
@Table(name = "cell_details")
@Data
@EqualsAndHashCode(callSuper = true)
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CellDetail extends BaseEntity {
    
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    private String motCle;
    
    private LocalDate dateFrozen;
    
    private LocalDate expiryDate;
    
    private String identifiant;

    private Float quantity;
    
    private Float nbEchantillons;
    
    private String proprietaire;
    
  // Nouvelle description libre de la cellule / échantillon
  private String description;
    
  @OneToMany(mappedBy = "cellDetail", fetch = FetchType.EAGER, cascade = CascadeType.ALL)
  @JsonIgnoreProperties("cellDetail")
  private List<Cell> cells;
    
  }
