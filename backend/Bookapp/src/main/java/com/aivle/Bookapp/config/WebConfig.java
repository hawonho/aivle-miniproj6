package com.aivle.Bookapp.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.nio.file.Path;
import java.nio.file.Paths;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    // 프로필 이미지 저장 경로
    @Value("${app.profile-upload-dir:./data/profiles}")
    private String profileUploadDir;

    // 기존 CORS 설정
    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/**")
                .allowedOrigins(
                        "http://localhost:5173",
                        "https://d1354d0gfg99ux.cloudfront.net",
                        "https://genielibrary.kro.kr",
                        "https://genielibrary.dpdns.org"
                )
                .allowedMethods(
                        "GET",
                        "POST",
                        "PUT",
                        "PATCH",
                        "DELETE",
                        "OPTIONS"
                )
                .allowedHeaders("*")
                .allowCredentials(true)
                .maxAge(3600);
    }

    // 프로필 이미지 접근 경로 설정
    @Override
    public void addResourceHandlers(
            ResourceHandlerRegistry registry
    ) {

        Path profileDir = Paths.get(profileUploadDir)
                .toAbsolutePath()
                .normalize();

        String profileLocation =
                profileDir.toUri().toString();

        if (!profileLocation.endsWith("/")) {
            profileLocation += "/";
        }

        registry.addResourceHandler("/images/profiles/**")
                .addResourceLocations(profileLocation);
    }
}
