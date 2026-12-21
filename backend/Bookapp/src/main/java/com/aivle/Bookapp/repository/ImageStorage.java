package com.aivle.Bookapp.repository;

/**
 * 이미지 저장소 (DB가 아니라 파일/S3에 접근하는 리포지토리)
 *
 * 구현체
 * - LocalImageStorage : app.storage.type=local (기본값, 로컬 개발·테스트) → 디스크
 * - S3ImageStorage    : app.storage.type=s3    (운영)                  → S3
 *
 * key 형식: images/covers/{uuid}.png, images/profiles/{uuid}.png
 * (DB에 저장되는 URL "/images/..." 에서 맨 앞 "/" 만 뺀 값)
 */
public interface ImageStorage {

    void save(String key, byte[] bytes, String contentType);

    void delete(String key);
}
