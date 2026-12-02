package com.schemathesis.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.schemathesis.model.dto.NetworkConfig;
import com.schemathesis.model.dto.ReportConfig;
import com.schemathesis.model.dto.TestPlanConfig;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

/** Effective runtime options: plan overrides > environment auth > environment headers. */
@Service
@RequiredArgsConstructor
public class EnvironmentRuntimeResolver {
    private final EnvironmentProfileService profiles;
    private final ObjectMapper mapper;

    public TestPlanConfig resolve(String projectId, TestPlanConfig source) {
        if (source == null || source.getEnvironmentId() == null || source.getEnvironmentId().isBlank())
            return source;
        var profile = profiles.runtime(projectId, source.getEnvironmentId());
        TestPlanConfig result = mapper.convertValue(source, TestPlanConfig.class);
        if (Boolean.TRUE.equals(result.getInheritEnvironment()) || result.getBaseUrl() == null || result.getBaseUrl().isBlank())
            result.setBaseUrl(profile.baseUrl());
        NetworkConfig network = result.getNetwork() == null ? new NetworkConfig() : result.getNetwork();
        if (network.getRequestTimeout() == null) network.setRequestTimeout(profile.requestTimeout());
        if (network.getTlsVerify() == null) network.setTlsVerify(profile.tlsVerify());
        if (network.getProxy() == null || network.getProxy().isBlank())
            network.setProxy(profile.proxyUrl() == null || profile.proxyUrl().isBlank() ? null : profile.proxyUrl());
        Map<String, NetworkConfig.HeaderEntry> merged = new LinkedHashMap<>();
        profile.headers().forEach(header -> merged.put(header.getName().toLowerCase(Locale.ROOT), header));
        if (network.getHeaders() != null) network.getHeaders().forEach(header -> {
            if (header.getName() != null && header.getValue() != null && !header.getValue().isBlank())
                merged.put(header.getName().toLowerCase(Locale.ROOT), header);
        });
        network.setHeaders(new java.util.ArrayList<>(merged.values()));
        boolean planAuthorization = source.getNetwork() != null && source.getNetwork().getHeaders() != null &&
            source.getNetwork().getHeaders().stream().anyMatch(header -> "Authorization".equalsIgnoreCase(header.getName()));
        if (network.getAuth() == null && !planAuthorization)
            network.setAuth(profile.basicAuth());
        result.setNetwork(network);
        ReportConfig report = result.getReport() == null ? new ReportConfig() : result.getReport();
        report.setOutputSanitize(true);
        result.setReport(report);
        return result;
    }
}
