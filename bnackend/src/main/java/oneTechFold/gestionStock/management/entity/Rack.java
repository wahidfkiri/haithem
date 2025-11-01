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
@Table(name = "racks")
@Data
@EqualsAndHashCode(callSuper = true)
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Rack extends BaseEntity {
    
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    @Column(nullable = false)
    private String name;
    
    private String description;
    
    @ManyToOne
    @JoinColumn(name = "tank_id")
    @JsonIgnoreProperties("racks")
    private Tank tank;
    
    @OneToMany(mappedBy = "rack", fetch = FetchType.EAGER, cascade = CascadeType.ALL)
    @JsonIgnoreProperties("rack")
    private List<Box> boxes;
}
