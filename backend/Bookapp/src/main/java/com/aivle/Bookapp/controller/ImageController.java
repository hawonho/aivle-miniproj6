package com.aivle.Bookapp.controller;

import com.aivle.Bookapp.repository.S3ImageStorage;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import software.amazon.awssdk.core.ResponseBytes;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.services.s3.model.S3Exception;

import java.time.Duration;

// S3 모드(운영)에서 /images/covers/**, /images/profiles/** 를 S3에서 읽어 응답
// 로컬 모드에서는 등록되지 않고, 기존 CoverImageConfig / WebConfig 가 디스크에서 응답
// (CloudFront 를 붙여 /images/* 를 S3로 직접 연결하면 이 컨트롤러는 삭제 가능)
@RestController
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.storage.type", havingValue = "s3")
public class ImageController {

    private final S3ImageStorage storage;

    @GetMapping("/images/{type}/{filename}")
    public ResponseEntity<byte[]> getImage(
            @PathVariable String type,
            @PathVariable String filename
    ) {

        // 우리가 만든 파일 이름 형식만 허용 (임의 경로 조회 차단)
        boolean validType = type.equals("covers") || type.equals("profiles");
        boolean validName = filename.matches("[0-9a-fA-F-]{36}\\.(png|jpg|webp)");

        if (!validType || !validName) {
            return ResponseEntity.notFound().build();
        }

        try {
            ResponseBytes<GetObjectResponse> object =
                    storage.get("images/" + type + "/" + filename);

            String contentType = object.response().contentType();

            return ResponseEntity.ok()
                    .contentType(MediaType.parseMediaType(
                            contentType != null ? contentType : "application/octet-stream"))
                    // 파일 이름이 매번 새 UUID 라 내용이 바뀌지 않으므로 오래 캐시
                    .cacheControl(CacheControl.maxAge(Duration.ofDays(30)).cachePublic())
                    .body(object.asByteArray());

        } catch (S3Exception e) {
            // 없는 파일: ListBucket 권한이 없으면 S3가 404 대신 403을 돌려줌 → 둘 다 404로 응답
            if (e.statusCode() == 404 || e.statusCode() == 403) {
                return ResponseEntity.notFound().build();
            }
            throw e;
        }
    }
}
