package com.aivle.Bookapp.repository;

import com.aivle.Bookapp.exception.ImageStorageException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

// 로컬 디스크 저장소 (로컬 개발, CodeBuild 테스트용)
// 저장 폴더는 기존과 같음 → CoverImageConfig / WebConfig 의 /images/** 핸들러가 그대로 응답
@Component
@ConditionalOnProperty(name = "app.storage.type", havingValue = "local", matchIfMissing = true)
public class LocalImageStorage implements ImageStorage {

    private static final String COVERS = "images/covers/";
    private static final String PROFILES = "images/profiles/";

    @Value("${app.cover-upload-dir:./uploads/covers}")
    private String coverDir;

    @Value("${app.profile-upload-dir:./data/profiles}")
    private String profileDir;

    // key → 실제 파일 경로
    private Path resolve(String key) {
        Path base;
        String filename;

        if (key.startsWith(COVERS)) {
            base = Paths.get(coverDir);
            filename = key.substring(COVERS.length());
        } else if (key.startsWith(PROFILES)) {
            base = Paths.get(profileDir);
            filename = key.substring(PROFILES.length());
        } else {
            throw new IllegalArgumentException("알 수 없는 이미지 경로: " + key);
        }

        Path dir = base.toAbsolutePath().normalize();
        Path path = dir.resolve(filename).normalize();

        // 폴더 밖으로 나가는 경로 차단
        if (!dir.equals(path.getParent())) {
            throw new IllegalArgumentException("잘못된 이미지 경로: " + key);
        }
        return path;
    }

    @Override
    public void save(String key, byte[] bytes, String contentType) {
        try {
            Path path = resolve(key);
            Files.createDirectories(path.getParent());
            Files.write(path, bytes);
        } catch (IOException e) {
            throw new ImageStorageException("이미지 저장 실패: " + key, e);
        }
    }

    @Override
    public void delete(String key) {
        try {
            Files.deleteIfExists(resolve(key));
        } catch (IOException e) {
            throw new ImageStorageException("이미지 삭제 실패: " + key, e);
        }
    }
}
