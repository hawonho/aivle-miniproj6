package com.aivle.Bookapp.repository;

import com.aivle.Bookapp.exception.ImageStorageException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import software.amazon.awssdk.core.ResponseBytes;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

// S3 저장소 (운영용, app.storage.type=s3)
// 자격 증명은 EC2 인스턴스 역할을 자동으로 사용 (액세스 키 불필요)
@Component
@ConditionalOnProperty(name = "app.storage.type", havingValue = "s3")
public class S3ImageStorage implements ImageStorage {

    private final S3Client s3 = S3Client.builder()
            .region(Region.AP_NORTHEAST_2)
            .build();

    @Value("${app.s3.bucket}")
    private String bucket;

    @Override
    public void save(String key, byte[] bytes, String contentType) {
        try {
            s3.putObject(
                    PutObjectRequest.builder()
                            .bucket(bucket)
                            .key(key)
                            .contentType(contentType)
                            .build(),
                    RequestBody.fromBytes(bytes)
            );
        } catch (SdkException e) {
            throw new ImageStorageException("S3 업로드 실패: " + key, e);
        }
    }

    @Override
    public void delete(String key) {
        try {
            s3.deleteObject(
                    DeleteObjectRequest.builder()
                            .bucket(bucket)
                            .key(key)
                            .build()
            );
        } catch (SdkException e) {
            throw new ImageStorageException("S3 삭제 실패: " + key, e);
        }
    }

    // 이미지 조회 (ImageController 에서 사용)
    public ResponseBytes<GetObjectResponse> get(String key) {
        return s3.getObjectAsBytes(
                GetObjectRequest.builder()
                        .bucket(bucket)
                        .key(key)
                        .build()
        );
    }
}
