package net.hasagj.backend.models;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

public class ElementTest {
    Element element;

    @BeforeEach
    void setUp() {
        element = new Card();
    }

    @Test
    @DisplayName("")
    void shouldSaveRelationships_whenSettingPlacement() {
        ElementPlacement placement = new ElementPlacement();

        element.setPlacement(placement);

        assertThat(placement.getElement()).isEqualTo(element);
        assertThat(element.getPlacement()).isEqualTo(placement);
    }
}
