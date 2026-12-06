package net.hasagj.backend.models;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;


public class CardTest {
    private Card card;

    @BeforeEach
    void setUp() {
        card = new Card();
        for (int i = 0; i < 5; i++) {
            card.addPhoto(new Photo(), i);
        }
    }

    @Test
    @DisplayName("When a photo is inserted into the middle of the list, the order should remain sequential and the photo's relationship with the card should be set")
    void shouldSaveOrderOfPhotos_whenAddingPhotoToMiddleOfList() {
        Photo photo = new Photo();
        int position = 2;

        card.addPhoto(photo, position);

        assertThat(card.getPhotos()).hasSize(6)
                .extracting(Photo::getOrderInCard)
                .containsExactly(0, 1, 2, 3, 4, 5);
        assertThat(photo.getCard()).isEqualTo(card);
        assertThat(photo.getOrderInCard()).isEqualTo(position);
        assertThat(card.getPhoto(position)).isEqualTo(photo);
    }

    @Test
    @DisplayName("When a photo is removed from the list, the order should remain sequential and the photo's relationship with the card should be cleared")
    void shouldSaveOrderOfPhotos_whenPhotoRemovedFromList() {
        Photo photo = card.getPhoto(2);

        card.removePhoto(photo);

        assertThat(card.getPhotos()).hasSize(4)
                .extracting(Photo::getOrderInCard)
                .containsExactly(0, 1, 2, 3);
        assertThat(photo.getCard()).isNull();
        assertThat(photo.getOrderInCard()).isNull();
        assertThat(card.hasPhoto(photo)).isFalse();
    }

    @Test
    @DisplayName("When the card does not contain the photo to be removed, the method should return false and leave the list unchanged")
    void shouldReturnFalse_whenCardDoNotContainsPhotoToRemove() {
        Photo photo = new Photo();
        List<Photo> initialList = card.getPhotos();

        boolean result = card.removePhoto(photo);

        assertThat(result).isFalse();
        assertThat(card.getPhotos()).containsExactlyElementsOf(initialList);
    }

    @Test
    @DisplayName("When the photo to be added is null, the method should return false and leave the list unchanged")
    void shouldReturnFalse_whenPhotoIsNull() {
        List<Photo> initialList = card.getPhotos();

        boolean result = card.addPhoto(null, 2);

        assertThat(result).isFalse();
        assertThat(card.getPhotos()).containsExactlyElementsOf(initialList);
    }

    @Test
    @DisplayName("When the position is null, the method should return false and leave the list unchanged")
    void shouldReturnFalse_whenPositionIsNull() {
        Photo photo = new Photo();
        List<Photo> initialList = card.getPhotos();

        boolean result = card.addPhoto(photo, null);

        assertThat(result).isFalse();
        assertThat(card.getPhotos()).containsExactlyElementsOf(initialList);
    }

    @Test
    @DisplayName("When the position is negative, the method should return false and leave the list unchanged")
    void shouldReturnFalse_whenPositionIsNegative() {
        Photo photo = new Photo();
        List<Photo> initialList = card.getPhotos();

        boolean result = card.addPhoto(photo, -1);

        assertThat(result).isFalse();
        assertThat(card.getPhotos()).containsExactlyElementsOf(initialList);
    }

    @Test
    @DisplayName("When the position is out of range, the method should return false and leave the list unchanged")
    void shouldReturnFalse_whenPositionIsOutOfRange() {
        Photo photo = new Photo();
        List<Photo> initialList = card.getPhotos();

        boolean result = card.addPhoto(photo, Integer.MAX_VALUE);

        assertThat(result).isFalse();
        assertThat(card.getPhotos()).containsExactlyElementsOf(initialList);
    }
}
