package oneTechFold.gestionStock.management.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.NoArgsConstructor;
import oneTechFold.gestionStock.management.enums.CellState;

import java.util.List;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;


@Entity
@Table(name = "cells")
@Data
@EqualsAndHashCode(callSuper = true)
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Cell extends BaseEntity {
    
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    @Column(name = "cell_row", nullable = false)
    private Integer row;
    
    @Column(name = "cell_col", nullable = false)
    private Integer col;
    
    @Column(name = "name")
    private String name;
    
    @Enumerated(EnumType.STRING)
    private CellState state;

    private String reserverName; // Personne ayant effectué la réservation
    private String reservedBy ;
    
    @ManyToOne
    @JoinColumn(name = "box_id")
    @JsonIgnoreProperties("cells")
    private Box box;

    @ManyToOne
    @JoinColumn(name = "cell_type_id")
    @JsonIgnoreProperties("cells")
    private CellType cellType;
    
    @ManyToOne
    @JoinColumn(name = "cell_detail_id")
    @JsonIgnoreProperties("cells")
    private CellDetail cellDetail;

}
