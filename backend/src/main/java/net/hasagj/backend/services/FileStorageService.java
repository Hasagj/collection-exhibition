package net.hasagj.backend.services;

import jakarta.annotation.PostConstruct;
import net.hasagj.backend.config.StorageProperties;
import net.hasagj.backend.exceptions.photo.PhotoBadPathException;
import net.hasagj.backend.exceptions.storage.FileIsNotImageException;
import net.hasagj.backend.exceptions.storage.StorageException;
import net.hasagj.backend.util.SlugUtils;
import org.apache.tika.Tika;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.*;
import java.nio.file.attribute.FileTime;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;

@Service
public class FileStorageService {

    private static final Logger LOGGER = LoggerFactory.getLogger(FileStorageService.class);
    private static final String STAGING_DIR = ".staging";

    // Белый список реальных MIME-типов и жестко заданных расширений
    private static final Map<String, String> ALLOWED_IMAGE_TYPES = Map.of(
            "image/jpeg", "jpg",
            "image/png", "png",
            "image/webp", "webp"
    );

    private final StorageProperties storageProperties;
    private final Tika tika = new Tika();

    public FileStorageService(StorageProperties storageProperties) {
        this.storageProperties = storageProperties;
    }

    @PostConstruct
    public void init() {
        try {
            Path rootPath = storageProperties.root().toAbsolutePath().normalize();
            Path stagingPath = rootPath.resolve(STAGING_DIR);
            Files.createDirectories(stagingPath);
            LOGGER.info("File storage initialised: {}", rootPath);
        } catch (IOException e) {
            throw new StorageException("Error due creating file storage");
        }
    }

    public Path saveToStaging(MultipartFile file) {
        String tempRelativePath = STAGING_DIR + "/" + UUID.randomUUID() + ".part";
        Path stagingTarget = resolveSafePath(tempRelativePath);

        try (InputStream inputStream = file.getInputStream()) {
            Files.copy(inputStream, stagingTarget, StandardCopyOption.REPLACE_EXISTING);
            return stagingTarget;
        } catch (IOException e) {
            deleteQuietly(stagingTarget);
            throw new StorageException("Error due saving file");
        }
    }

    public String validateAndGetExtension(Path filePath) {
        try {
            String detectedMimeType = tika.detect(filePath);
            String safeExtension = ALLOWED_IMAGE_TYPES.get(detectedMimeType);

            if (safeExtension == null) {
                throw new FileIsNotImageException();
            }
            return safeExtension;
        } catch (IOException e) {
            throw new StorageException("Error due reading file");
        }
    }

    public Path moveAtomically(Path stagingFile, String targetRelativePath) {
        Path targetPath = resolveSafePath(targetRelativePath);
        try {
            Files.createDirectories(targetPath.getParent());

            return Files.move(stagingFile, targetPath, StandardCopyOption.ATOMIC_MOVE);
        } catch (IOException e) {
            throw new StorageException("Error due moving file");
        }
    }

    public Path resolveSafePath(String relativePath) {
        if (relativePath == null || relativePath.isBlank()) {
            throw new PhotoBadPathException(relativePath);
        }

        Path rootLocation = storageProperties.root().toAbsolutePath().normalize();
        Path destinationFile = rootLocation.resolve(relativePath).normalize();

        if (!destinationFile.startsWith(rootLocation) || destinationFile.equals(rootLocation)) {
            throw new StorageException("Path is out of root directory");
        }

        return destinationFile;
    }

    public void deleteQuietly(Path path) {
        if (path == null) {
            return;
        }
        try {
            Files.deleteIfExists(path);
        } catch (IOException e) {
            LOGGER.warn("File updating failed {}: {}", path, e.getMessage());
        }
    }

    public String buildRelativePhotoPath(
            Long collectionId,
            String originalFilename,
            Long photoId,
            String validatedExtension
    ) {
        String safeBaseName = SlugUtils.sanitizeBaseName(originalFilename);
        return String.format("collection%d/%s%d.%s",
                collectionId,
                safeBaseName,
                photoId,
                validatedExtension
        );
    }

    @Scheduled(fixedRate = 3_600_000)
    public void cleanupStagingDirectory() {
        Path stagingDir = storageProperties.root().toAbsolutePath().normalize().resolve(STAGING_DIR);
        if (!Files.exists(stagingDir)) {
            return;
        }

        Instant cutoff = Instant.now().minus(Duration.ofHours(1));
        int deletedCount = 0;

        try (Stream<Path> files = Files.list(stagingDir)) {
            List<Path> expiredFiles = files
                    .filter(Files::isRegularFile)
                    .filter(path -> isOlderThan(path, cutoff))
                    .toList();

            for (Path file : expiredFiles) {
                deleteQuietly(file);
                deletedCount++;
            }

            if (deletedCount > 0) {
                LOGGER.info("Clean up .staging: deleted {} outdated temporary files", deletedCount);
            }
        } catch (IOException e) {
            LOGGER.error("Error due scanning .staging", e);
        }
    }

    private boolean isOlderThan(Path path, Instant cutoff) {
        try {
            FileTime lastModified = Files.getLastModifiedTime(path);
            return lastModified.toInstant().isBefore(cutoff);
        } catch (IOException e) {
            return false;
        }
    }

}
