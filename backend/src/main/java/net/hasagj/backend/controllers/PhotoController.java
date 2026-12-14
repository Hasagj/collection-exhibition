package net.hasagj.backend.controllers;

import net.hasagj.backend.dto.PhotoDto;
import net.hasagj.backend.services.FileStorageService;
import net.hasagj.backend.services.PhotoService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.List;

@RestController
@RequestMapping("/api/collections/{collectionId}/photos")
public class PhotoController {
    private final PhotoService photoService;

    private static final Logger LOGGER = LoggerFactory.getLogger(PhotoController.class);

    public PhotoController(PhotoService photoService) {
        this.photoService = photoService;
    }

    @GetMapping
    public List<PhotoDto.SimpleResponse> getPhotos(@PathVariable Long collectionId) {
        return photoService.getAll(collectionId);
    }

    @GetMapping("/{id}")
    public PhotoDto.Response getPhoto(@PathVariable Long id, @PathVariable Long collectionId) {
        return photoService.get(id, collectionId);
    }

    @GetMapping("/{id}/content")
    public ResponseEntity<Resource> getPhotoContent(
            @PathVariable Long id,
            @PathVariable Long collectionId
    ) throws IOException {

        Path filePath = photoService.getFilePath(id, collectionId);
        Resource resource = new UrlResource(filePath.toUri());

        if (!resource.exists() || !resource.isReadable()) {
            LOGGER.warn("Photo ID={} exists in DB, but not found on disk: {}", id, filePath);
            return ResponseEntity.notFound().build();
        }

        String contentType = Files.probeContentType(filePath);
        if (contentType == null) {
            contentType = MediaType.APPLICATION_OCTET_STREAM_VALUE;
        }

        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(contentType))
                .cacheControl(CacheControl.maxAge(Duration.ofDays(30)).cachePublic())
                .body(resource);
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public PhotoDto.SimpleResponse uploadPhoto(
            @PathVariable Long collectionId, @RequestPart("file") MultipartFile file
    ) {
        return photoService.upload(collectionId, file);
    }

    @DeleteMapping("/{id}")
    public PhotoDto.SimpleResponse deletePhoto(
            @PathVariable Long id,
            @PathVariable Long collectionId
    ) {
        return photoService.delete(id, collectionId);
    }

}
