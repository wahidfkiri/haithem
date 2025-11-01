package oneTechFold.gestionStock.management.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.NoRepositoryBean;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;





@NoRepositoryBean
public interface BaseRepository<T, ID> extends JpaRepository<T, ID>, JpaSpecificationExecutor<T> {
    
    // ===== MÉTHODES DE BASE AVEC SOFT DELETE AUTOMATIQUE =====
    
     @Override
     @Query("SELECT e FROM #{#entityName} e WHERE e.isDeleted = false OR e.isDeleted IS NULL")
     List<T> findAll();
    
    @Override
    @Query("SELECT e FROM #{#entityName} e WHERE e.id IN :ids AND (e.isDeleted = false OR e.isDeleted IS NULL)")
    List<T> findAllById(@Param("ids") Iterable<ID> ids);
    
    @Override
    @Query("SELECT COUNT(e) FROM #{#entityName} e WHERE e.isDeleted = false OR e.isDeleted IS NULL")
    long count();


    @Override
    @Query("SELECT CASE WHEN COUNT(e) > 0 THEN true ELSE false END FROM #{#entityName} e WHERE e.id = :id AND (e.isDeleted = false OR e.isDeleted IS NULL)")
    boolean existsById(@Param("id") ID id);
    
    @Override
    @Query("SELECT e FROM #{#entityName} e WHERE e.id = :id AND (e.isDeleted = false OR e.isDeleted IS NULL)")
    Optional<T> findById(@Param("id") ID id);
    
    // ===== MÉTHODES POUR ACCÉDER AUX DONNÉES SUPPRIMÉES =====
    
    @Query("SELECT e FROM #{#entityName} e WHERE e.isDeleted = true")
    List<T> findAllDeleted();
    
    @Query("SELECT e FROM #{#entityName} e WHERE e.id = :id AND e.isDeleted = true")
    Optional<T> findDeletedById(@Param("id") ID id);
    
    @Query("SELECT COUNT(e) FROM #{#entityName} e WHERE e.isDeleted = true")
    long countDeleted();
    
    // ===== MÉTHODES POUR ACCÉDER À TOUTES LES DONNÉES =====
    
    @Query("SELECT e FROM #{#entityName} e")
    List<T> findAllIncludingDeleted();
    
    @Query("SELECT e FROM #{#entityName} e WHERE e.id = :id")
    Optional<T> findByIdIncludingDeleted(@Param("id") ID id);
    
    @Query("SELECT COUNT(e) FROM #{#entityName} e")
    long countTotal();

    // ===== MÉTHODES DE RECHERCHE SIMPLES =====

    @Query("SELECT e FROM #{#entityName} e WHERE (e.isDeleted = false OR e.isDeleted IS NULL) AND " +
            "e.createAt BETWEEN :startDate AND :endDate")
    List<T> findByCreateDateBetween(@Param("startDate") LocalDate startDate,
                                    @Param("endDate") LocalDate endDate);

    @Query("SELECT e FROM #{#entityName} e WHERE (e.isDeleted = false OR e.isDeleted IS NULL) AND " +
            "e.createBy = :createBy")
    List<T> findByCreateBy(@Param("createBy") String createBy);

    @Query("SELECT e FROM #{#entityName} e WHERE (e.isDeleted = false OR e.isDeleted IS NULL) AND " +
            "e.updateBy = :updateBy")
    List<T> findByUpdateBy(@Param("updateBy") String updateBy);

    // Cherche un champ dans la classe ET ses super-classes
    private static java.lang.reflect.Field findFieldDeep(Class<?> type, String name) {
        Class<?> c = type;
        while (c != null) {
            try {
                java.lang.reflect.Field f = c.getDeclaredField(name);
                f.setAccessible(true);
                return f;
            } catch (NoSuchFieldException ignored) {
                c = c.getSuperclass();
            }
        }
        return null;
    }

    // ===== MÉTHODES DE SUPPRESSION LOGIQUE =====

    default void softDelete(T entity) {
    try {
            // isDeleted dans BaseEntity -> on cherche en profondeur
            java.lang.reflect.Field isDeletedField = findFieldDeep(entity.getClass(), "isDeleted");
            if (isDeletedField == null) {
                throw new RuntimeException("Champ 'isDeleted' introuvable dans la hiérarchie de " + entity.getClass());
            }
            isDeletedField.set(entity, true);

            // Optionnel : si tu as deleteAt / updateAt, les renseigner proprement
            java.lang.reflect.Field deleteAtField = findFieldDeep(entity.getClass(), "deleteAt");
            if (deleteAtField != null) {
                Object now = java.time.LocalDateTime.now();
                deleteAtField.set(entity, now);
            }

            save(entity);
        } catch (Exception e) {
            throw new RuntimeException("Erreur lors de la suppression logique", e);
        }
    }

    default void softDeleteById(ID id) {
        findById(id).ifPresent(this::softDelete);
    }

    // ===== REDIRECTION VERS SOFT DELETE =====

    @Override
    default void deleteById(ID id) {
        softDeleteById(id);
    }

    @Override
    default void delete(T entity) {
        softDelete(entity);
    }

    @Override
    default void deleteAll() {
        findAll().forEach(this::softDelete);
    }
    
}
