package com.aivle.Bookapp.service;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import javax.crypto.SecretKey;
import java.time.Instant;
import java.util.Date;

@Service
public class TokenService {

    private final SecretKey secretKey;
    private final long expiration;

    // JWT 비밀키 및 만료 시간 설정
    public TokenService(
            @Value("${jwt.secret}") String secret,
            @Value("${jwt.expiration}") long expiration
    ) {
        this.secretKey = Keys.hmacShaKeyFor(
                Decoders.BASE64.decode(secret)
        );
        this.expiration = expiration;
    }

    // JWT 토큰 생성
    public String createToken(Long userId) {

        Instant now = Instant.now();

        return Jwts.builder()
                .subject(String.valueOf(userId))
                .issuedAt(Date.from(now))
                .expiration(
                        Date.from(now.plusSeconds(expiration))
                )
                .signWith(secretKey, Jwts.SIG.HS256)
                .compact();
    }

    // JWT 토큰 검증
    public Long validateToken(String authorization) {

        String token = extractToken(authorization);

        try {
            Claims claims = Jwts.parser()
                    .verifyWith(secretKey)
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();

            return Long.valueOf(claims.getSubject());

        } catch (JwtException | IllegalArgumentException e) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "유효하지 않거나 만료된 토큰입니다."
            );
        }
    }

    // 로그아웃
    public void removeToken(String authorization) {
        validateToken(authorization);

        // JWT는 서버에 저장하지 않으므로
        // 프론트엔드에서 토큰을 삭제하여 로그아웃 처리
    }

    // Authorization 헤더에서 토큰 추출
    private String extractToken(String authorization) {

        if (authorization == null
                || !authorization.startsWith("Bearer ")
                || authorization.length() <= 7) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "인증 정보가 없습니다."
            );
        }

        return authorization.substring(7);
    }
}