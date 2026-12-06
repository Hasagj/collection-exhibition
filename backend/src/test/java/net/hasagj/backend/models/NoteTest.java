package net.hasagj.backend.models;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

public class NoteTest {
    private Note note;
    private Note noteWithElement;

    @BeforeEach
    void setUp() {
        note = new Note();
        noteWithElement = new Note();
        noteWithElement.addElement(new Card());
    }

    @Test
    @DisplayName("Should return false when the passed element is another note")
    void shouldReturnFalse_whenElementIsOtherNote() {
        Note otherNote = new Note();

        boolean result = note.addElement(otherNote);

        assertThat(result).isFalse();
    }

    @Test
    @DisplayName("Should return false when the passed element already belongs to this note")
    void shouldReturnFalse_whenElementIsAlreadyInNote() {
        Element element = noteWithElement.getElements().getFirst();

        boolean result = noteWithElement.addElement(element);

        assertThat(result).isFalse();
    }

    @Test
    @DisplayName("Should return false when the passed element is the root shelf")
    void shouldReturnFalse_whenElementIsRootShelf() {
        Collection collection = new Collection();
        Shelf root = Shelf.createRoot(collection);

        boolean result = note.addElement(root);

        assertThat(result).isFalse();
    }
}
