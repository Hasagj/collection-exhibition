package net.hasagj.backend.models;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

public class ShelfTest {
    private Shelf shelf;

    @BeforeEach
    void setUp() {
        shelf = new Shelf();
        for (int i = 0; i < 5; i++) {
            shelf.addPlacement(new ElementPlacement());
        }
    }

    @Test
    @DisplayName("When a shelf is created using a factory, it should maintain an association with the collection")
    void shouldSaveRelationships_whenCreatingShelfWithCreateRootMethod() {
        Collection collection = new Collection();

        Shelf root = Shelf.createRoot(collection);

        assertThat(root.getCollection()).isEqualTo(collection);
        assertThat(collection.getRootShelf()).isEqualTo(root);
        assertThat(root.isRoot()).isTrue();
        assertThat(root.getPlacement()).isNull();
    }

    @Test
    @DisplayName("When an inner placement is added, it should maintain its association with the current shelf")
    void shouldSaveRelationships_whenAddingInnerPlacement() {
        ElementPlacement placement = new ElementPlacement();

        shelf.addPlacement(placement);

        assertThat(placement.getShelf()).isEqualTo(shelf);
        assertThat(shelf.hasPlacement(placement)).isTrue();
    }

    @Test
    @DisplayName("When an inner placement is removed, its connection to the shelf must be cleared")
    void shouldCleanRelationships_whenRemovingInnerPlacement() {
        ElementPlacement placement = shelf.getInnerPlacement(0);

        boolean result = shelf.removePlacement(placement);

        assertThat(result).isTrue();
        assertThat(placement.getShelf()).isNull();
        assertThat(shelf.hasPlacement(placement)).isFalse();
        assertThat(shelf.getInnerPlacements().size()).isEqualTo(4);
    }

    @Test
    @DisplayName("Should return false if the shelf does not contain the inner placement that needs to be removed")
    void shouldReturnFalse_whenShelfDoNotContainsInnerPlacementToRemove() {
        ElementPlacement placement = new ElementPlacement();

        boolean result = shelf.removePlacement(placement);

        assertThat(result).isFalse();
        assertThat(placement.getShelf()).isNull();
        assertThat(shelf.getInnerPlacements().size()).isEqualTo(5);
    }
}
