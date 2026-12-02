package com.schemathesis.model.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.AssertTrue;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
@JsonIgnoreProperties(ignoreUnknown = true)
public class SchemaSource {
    @NotBlank
    @Pattern(regexp = "url|file")
    private String type;
    private String url;    // when type=url
    private String fileId; // when type=file

    @AssertTrue(message = "Schema URL or uploaded file ID is required")
    @JsonIgnore
    public boolean isSourceValid() {
        if ("file".equals(type)) return fileId != null && fileId.matches("[0-9a-fA-F-]{36}\\.(json|yaml|yml)");
        if (!"url".equals(type) || url == null) return false;
        try {
            var uri = java.net.URI.create(url);
            return ("http".equals(uri.getScheme()) || "https".equals(uri.getScheme())) && uri.getHost() != null;
        } catch (IllegalArgumentException e) {
            return false;
        }
    }
}
