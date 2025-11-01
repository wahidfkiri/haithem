package oneTechFold.gestionStock.management.entity;

import jakarta.persistence.*;
import lombok.Builder;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.List;

@Entity
@Table(name = "boxes")
@Data
@EqualsAndHashCode(callSuper = true)
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Box extends BaseEntity {
    
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private Integer rowCount;
    
    @Column(nullable = false)
    private Integer cols;
    
    private String description;
    
    @ManyToOne
    @JoinColumn(name = "rack_id")
    @JsonIgnoreProperties("boxes")
    private Rack rack;
    
    @OneToMany(mappedBy = "box", fetch = FetchType.EAGER, cascade = CascadeType.ALL)
    @JsonIgnoreProperties("box")
    private List<Cell> cells;
}
