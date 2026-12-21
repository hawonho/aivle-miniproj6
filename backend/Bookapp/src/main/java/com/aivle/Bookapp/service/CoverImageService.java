package com.aivle.Bookapp.service;

import com.aivle.Bookapp.exception.ImageStorageException;
import com.aivle.Bookapp.repository.ImageStorage;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.Base64;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CoverImageService {

    // 표지 이미지 저장소 (로컬: 디스크, 운영: S3)
    private final ImageStorage imageStorage;

    // Base64 이미지 → 저장소에 저장
    public String save(String imageData) {

        if (imageData == null || imageData.isBlank()) {
            return null;
        }

        // 기존에 저장된 이미지 경로라면 그대로 사용
        if (imageData.startsWith("/images/covers/")) {
            return imageData;
        }

        String extension;
        String prefix;
        String contentType;

        if (imageData.startsWith("data:image/webp;base64,")) {
            extension = ".webp";
            prefix = "data:image/webp;base64,";
            contentType = "image/webp";
        } else if (imageData.startsWith("data:image/png;base64,")) {
            extension = ".png";
            prefix = "data:image/png;base64,";
            contentType = "image/png";
        } else if (imageData.startsWith("data:image/jpeg;base64,")) {
            extension = ".jpg";
            prefix = "data:image/jpeg;base64,";
            contentType = "image/jpeg";
        } else {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "JPG, PNG, WebP 이미지만 저장할 수 있습니다."
            );
        }

        try {
            String base64 = imageData.substring(prefix.length());
            byte[] imageBytes = Base64.getDecoder().decode(base64);

            // 이미지 크기 제한: 5MB
            if (imageBytes.length == 0 ||
                    imageBytes.length > 5 * 1024 * 1024) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "표지 이미지 크기는 5MB 이하여야 합니다."
                );
            }

            String filename = UUID.randomUUID() + extension;

            // 저장소에 저장 (key = images/covers/{uuid}.png)
            imageStorage.save("images/covers/" + filename, imageBytes, contentType);

            // DB에는 이미지 파일 경로만 저장
            return "/images/covers/" + filename;

        } catch (ImageStorageException e) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "표지 이미지 저장에 실패했습니다."
            );
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "올바르지 않은 이미지 데이터입니다."
            );
        }
    }
}
