package com.aivle.Bookapp.exception;

// 이미지 저장소(디스크/S3) 작업 실패
public class ImageStorageException extends RuntimeException {

    public ImageStorageException(String message, Throwable cause) {
        super(message, cause);
    }
}
