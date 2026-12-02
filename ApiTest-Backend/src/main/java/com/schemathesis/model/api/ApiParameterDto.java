package com.schemathesis.model.api;

public record ApiParameterDto(String name, String in, boolean required, String type, String description) {}
