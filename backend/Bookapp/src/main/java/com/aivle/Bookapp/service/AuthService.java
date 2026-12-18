package com.aivle.Bookapp.service;

import com.aivle.Bookapp.datatransfer.LoginRequest;
import com.aivle.Bookapp.datatransfer.LoginResponse;
import com.aivle.Bookapp.datatransfer.SignupRequest;
import com.aivle.Bookapp.datatransfer.UpdateRequest;
import com.aivle.Bookapp.domain.User;
import com.aivle.Bookapp.repository.UserRepository;

import lombok.RequiredArgsConstructor;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;

import java.awt.image.BufferedImage;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Iterator;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordService passwordService;
    private final TokenService tokenService;

    /*// 프로필 이미지 저장 경로
    private static final Path PROFILE_DIR =
            Paths.get("data", "profiles")
                    .toAbsolutePath()
                    .normalize();*/

    // 프로필 이미지 저장 경로
    @Value("${app.profile-upload-dir:./data/profiles}")
    private String profileUploadDir;

    // 환경별 프로필 이미지 저장 경로 반환
    private Path getProfileDir() {
        return Paths.get(profileUploadDir)
                .toAbsolutePath()
                .normalize();
    }

    private static final String PROFILE_URL =
            "/images/profiles/";

    // 최대 이미지 크기: 5MB
    private static final long MAX_FILE_SIZE =
            5L * 1024 * 1024;

    // 회원 가입
    public void signup(SignupRequest signUp) {

        if (userRepository.existsByEmail(signUp.getEmail())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "이미 존재하는 이메일입니다."
            );
        }

        if (userRepository.existsByNickname(
                signUp.getNickname()
        )) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "이미 존재하는 닉네임입니다."
            );
        }

        User user = new User();

        user.setEmail(signUp.getEmail());
        user.setName(signUp.getName());
        user.setNickname(signUp.getNickname());
        user.setPw(
                passwordService.encode(signUp.getPw())
        );

        try {
            userRepository.saveAndFlush(user);

        } catch (DataIntegrityViolationException e) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "이미 등록된 회원 정보입니다."
            );
        }
    }

    // 로그인
    public LoginResponse login(LoginRequest login) {

        User user = userRepository.findByEmail(
                login.getEmail()
        ).orElseThrow(() ->
                new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "이메일이 존재하지 않습니다."
                )
        );

        if (!passwordService.matches(
                login.getPw(),
                user.getPw()
        )) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "비밀번호가 일치하지 않습니다."
            );
        }

        String token =
                tokenService.createToken(user.getId());

        return new LoginResponse(
                token,
                user.getId(),
                user.getName(),
                user.getNickname(),
                user.getEmail(),
                user.getProfileImageUrl()
        );
    }

    // 현재 로그인 사용자 조회
    public LoginResponse me(String authorization) {

        Long id =
                tokenService.validateToken(authorization);

        User user = userRepository.findById(id)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.UNAUTHORIZED
                        )
                );

        return new LoginResponse(
                authorization.substring(7),
                user.getId(),
                user.getName(),
                user.getNickname(),
                user.getEmail(),
                user.getProfileImageUrl()
        );
    }

    // 로그아웃
    public void logout(String authorization) {
        tokenService.removeToken(authorization);
    }

    // 회원 정보 수정
    public void update(
            String authorization,
            UpdateRequest update
    ) {

        Long id =
                tokenService.validateToken(authorization);

        User user = userRepository.findById(id)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND
                        )
                );

        // 이름 수정
        if (update.getName() != null) {
            user.setName(update.getName());
        }

        // 닉네임 수정
        if (update.getNickname() != null) {

            if (!update.getNickname().equals(
                    user.getNickname()
            ) && userRepository.existsByNickname(
                    update.getNickname()
            )) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "이미 존재하는 닉네임입니다."
                );
            }

            user.setNickname(update.getNickname());
        }

        // 비밀번호 수정
        if (update.getPw() != null) {

            if (update.getPw().isBlank()) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "비밀번호는 필수입니다."
                );
            }

            if (update.getCurrentPw() == null ||
                    !passwordService.matches(
                            update.getCurrentPw(),
                            user.getPw()
                    )) {
                throw new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "현재 비밀번호가 일치하지 않습니다."
                );
            }

            user.setPw(
                    passwordService.encode(update.getPw())
            );
        }

        userRepository.save(user);
    }

    // 프로필 이미지 업로드
    public String uploadProfileImage(
            String authorization,
            MultipartFile file
    ) {

        Long id =
                tokenService.validateToken(authorization);

        User user = userRepository.findById(id)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "회원이 존재하지 않습니다."
                        )
                );

        // 파일 존재 여부 검사
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "이미지 파일을 선택해주세요."
            );
        }

        // 파일 용량 검사
        if (file.getSize() > MAX_FILE_SIZE) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "이미지는 최대 5MB까지 업로드할 수 있습니다."
            );
        }

        String oldImageUrl = user.getProfileImageUrl();
        Path target = null;
        String imageUrl;

        try (
                ImageInputStream input =
                        ImageIO.createImageInputStream(
                                file.getInputStream()
                        )
        ) {

            if (input == null) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "올바른 이미지 파일이 아닙니다."
                );
            }

            Iterator<ImageReader> readers =
                    ImageIO.getImageReaders(input);

            if (!readers.hasNext()) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "JPG 또는 PNG 이미지를 선택해주세요."
                );
            }

            ImageReader reader = readers.next();

            try {
                reader.setInput(input, true, true);

                String format = reader.getFormatName();

                if (!format.equalsIgnoreCase("JPEG") &&
                        !format.equalsIgnoreCase("PNG")) {

                    throw new ResponseStatusException(
                            HttpStatus.BAD_REQUEST,
                            "JPG 또는 PNG 이미지만 지원합니다."
                    );
                }

                // 과도하게 큰 해상도 제한
                int width = reader.getWidth(0);
                int height = reader.getHeight(0);

                if (width > 4096 || height > 4096 ||
                        width <= 0 || height <= 0) {

                    throw new ResponseStatusException(
                            HttpStatus.BAD_REQUEST,
                            "이미지 해상도는 최대 4096px입니다."
                    );
                }

                BufferedImage image = reader.read(0);

                /*// 저장 폴더 생성
                Files.createDirectories(PROFILE_DIR);

                // 중복되지 않는 파일명 생성
                String filename =
                        UUID.randomUUID() + ".png";

                target = PROFILE_DIR.resolve(filename)
                        .normalize();*/

                // 환경별 저장 경로 가져오기
                Path profileDir = getProfileDir();

                // 저장 폴더 생성
                Files.createDirectories(profileDir);

                // 중복되지 않는 파일명 생성
                String filename =
                        UUID.randomUUID() + ".png";

                target = profileDir.resolve(filename)
                        .normalize();

                // 검증된 이미지를 PNG로 다시 저장
                if (!ImageIO.write(
                        image,
                        "png",
                        target.toFile()
                )) {
                    throw new IOException(
                            "이미지 변환 실패"
                    );
                }

                imageUrl = PROFILE_URL + filename;

            } finally {
                reader.dispose();
            }

        } catch (IOException e) {

            deleteFileQuietly(target);

            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "프로필 이미지 저장에 실패했습니다."
            );

        } catch (RuntimeException e) {

            deleteFileQuietly(target);
            throw e;
        }

        // DB에 프로필 이미지 URL 저장
        try {
            user.setProfileImageUrl(imageUrl);
            userRepository.saveAndFlush(user);

        } catch (RuntimeException e) {

            deleteFileQuietly(target);
            throw e;
        }

        // DB 저장 성공 후 기존 이미지 삭제
        deleteStoredProfileImage(oldImageUrl);

        return imageUrl;
    }

    // 프로필 이미지 삭제
    public void deleteProfileImage(
            String authorization
    ) {

        Long id =
                tokenService.validateToken(authorization);

        User user = userRepository.findById(id)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "회원이 존재하지 않습니다."
                        )
                );

        String oldImageUrl =
                user.getProfileImageUrl();

        // DB 이미지 경로 초기화
        user.setProfileImageUrl(null);

        userRepository.saveAndFlush(user);

        // 기존 이미지 파일 삭제
        deleteStoredProfileImage(oldImageUrl);
    }

    // 저장된 프로필 이미지 파일 삭제
    private void deleteStoredProfileImage(
            String imageUrl
    ) {

        if (imageUrl == null ||
                !imageUrl.startsWith(PROFILE_URL)) {
            return;
        }

        String filename =
                imageUrl.substring(PROFILE_URL.length());

        // 직접 생성한 파일명만 삭제하도록 제한
        if (!filename.matches(
                "[0-9a-fA-F-]{36}\\.png"
        )) {
            return;
        }

        /*Path filePath =
                PROFILE_DIR.resolve(filename).normalize();

        if (!PROFILE_DIR.equals(filePath.getParent())) {
            return;
        }*/

        Path profileDir = getProfileDir();

        Path filePath =
                profileDir.resolve(filename).normalize();

        if (!profileDir.equals(filePath.getParent())) {
            return;
        }

        deleteFileQuietly(filePath);
    }

    // 파일 삭제 실패 시 기존 회원 기능은 유지
    private void deleteFileQuietly(Path path) {

        if (path == null) {
            return;
        }

        try {
            Files.deleteIfExists(path);

        } catch (IOException e) {
            System.err.println(
                    "프로필 이미지 파일 삭제 실패: " + path
            );
        }
    }

    // 회원 탈퇴
    @Transactional
    public void delete(
            String authorization,
            String pw
    ) {

        Long id =
                tokenService.validateToken(authorization);

        User user = userRepository.findById(id)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "회원이 존재하지 않습니다."
                        )
                );

        if (pw == null ||
                !passwordService.matches(
                        pw,
                        user.getPw()
                )) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "비밀번호가 일치하지 않습니다."
            );
        }

        String oldImageUrl =
                user.getProfileImageUrl();

        // 기존 회원 탈퇴 방식 유지
        user.setEmail(
                "deleted_" + id + "@withdrawn.com"
        );

        user.setName("알 수 없음");

        user.setNickname(
                "알 수 없음#" + id
        );

        user.setPw(
                passwordService.encode(
                        UUID.randomUUID().toString()
                )
        );

        // 프로필 이미지 경로 제거
        user.setProfileImageUrl(null);

        userRepository.saveAndFlush(user);

        // 트랜잭션 성공 후 프로필 이미지 삭제
        org.springframework.transaction.support
                .TransactionSynchronizationManager
                .registerSynchronization(
                        new org.springframework.transaction.support
                                .TransactionSynchronization() {
                            @Override
                            public void afterCommit() {
                                deleteStoredProfileImage(
                                        oldImageUrl
                                );
                            }
                        }
                );

        tokenService.removeToken(authorization);
    }
}