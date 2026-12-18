package com.aivle.Bookapp.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.nio.file.Path;
import java.nio.file.Paths;

@Configuration
public class CoverImageConfig implements WebMvcConfigurer {

    @Value("${app.cover-upload-dir:./uploads/covers}")
    private String uploadDir;

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {

        Path directory = Paths.get(uploadDir)
                .toAbsolutePath()
                .normalize();

        String location = directory.toUri().toString();

        if (!location.endsWith("/")) {
            location += "/";
        }

        registry.addResourceHandler("/images/covers/**")
                .addResourceLocations(location);
    }
}