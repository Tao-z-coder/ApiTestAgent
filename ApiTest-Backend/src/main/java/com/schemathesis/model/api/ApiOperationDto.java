package com.schemathesis.model.api;

import java.util.List;

public record ApiOperationDto(
    String path,
    String method,
    String operationId,
    String summary,
    String description,
    List<String> tags,
    List<ApiParameterDto> parameters,
    boolean requestBodyRequired
) {}
