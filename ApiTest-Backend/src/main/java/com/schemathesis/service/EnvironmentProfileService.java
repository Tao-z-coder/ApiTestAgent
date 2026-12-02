package com.schemathesis.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.schemathesis.model.dto.NetworkConfig;
import org.springframework.transaction.annotation.Transactional;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Project environment metadata and encrypted runtime defaults. */
@Service
@RequiredArgsConstructor
public class EnvironmentProfileService {
    private static final Set<String> TYPES = Set.of("development", "test", "staging", "production");
    private static final Set<String> AUTH_TYPES = Set.of("none", "bearer", "api_key", "basic", "custom");
    private static final Pattern VARIABLE = Pattern.compile("\\$\\{([A-Za-z_][A-Za-z0-9_]*)}");
    private final JdbcTemplate jdbc;
    private final EnvironmentService environments;
    private final ProjectStore projects;
    private final EnvironmentCipher cipher;
    private final ObjectMapper mapper;

    public record FieldInput(String name, String value, Boolean sensitive) {}
    public record AuthInput(String type, String headerName, String username, String secret) {}
    public record Input(String name, String baseUrl, String description, String environmentType,
                        Double requestTimeout, Boolean tlsVerify, String proxyUrl,
                        List<FieldInput> headers, List<FieldInput> variables, AuthInput auth) {}
    public record FieldView(String name, String value, boolean sensitive, boolean configured) {}
    public record ProfileDto(String id, String projectId, String name, String baseUrl, String description,
                             String environmentType, Double requestTimeout, boolean tlsVerify,
                             String proxyUrl, List<FieldView> headers, List<FieldView> variables,
                             String authType, String authHeaderName, String authUsername,
                             boolean authConfigured, boolean isDefault, Instant createdAt, Instant updatedAt) {}
    public record ProbeResult(boolean reachable, Integer statusCode, long durationMs, String error) {}
    public record RuntimeProfile(String baseUrl, Double requestTimeout, boolean tlsVerify, String proxyUrl,
                                 List<NetworkConfig.HeaderEntry> headers, String basicAuth,
                                 String environmentType) {}
    private record Field(String name, String value, boolean sensitive) {}
    private record Auth(String type, String headerName, String username, String secret) {}
    private record Settings(List<Field> headers, List<Field> variables, Auth auth) {}
    private record Stored(String description, String type, Double timeout, boolean tlsVerify,
                          String proxy, Settings settings) {}

    public List<ProfileDto> list(String projectId) {
        String defaultId = projects.get(projectId).defaultEnvironmentId();
        return environments.list(projectId).stream()
            .map(env -> view(env, stored(env.id()), env.id().equals(defaultId))).toList();
    }

    public ProfileDto get(String projectId, String id) {
        return view(environments.get(projectId, id), stored(id),
            id.equals(projects.get(projectId).defaultEnvironmentId()));
    }

    public ProfileDto makeDefault(String projectId, String id) {
        projects.setDefaultEnvironment(projectId, id);
        return get(projectId, id);
    }

    @Transactional
    public ProfileDto create(String projectId, Input input) {
        validate(input);
        var env = environments.create(projectId, input.name(), input.baseUrl());
        write(env.id(), projectId, input, empty());
        return get(projectId, env.id());
    }

    @Transactional
    public ProfileDto update(String projectId, String id, Input input) {
        validate(input);
        var old = stored(id);
        environments.update(projectId, id, input.name(), input.baseUrl());
        write(id, projectId, input, old);
        return get(projectId, id);
    }

    @Transactional
    public ProfileDto copy(String projectId, String id, String newName) {
        if (newName == null || newName.isBlank()) bad("Environment name is required");
        var original = environments.get(projectId, id);
        var created = environments.create(projectId, newName.trim(), original.baseUrl());
        jdbc.update("INSERT INTO environment_profile (environment_id,project_id,description,environment_type," +
                "request_timeout,tls_verify,proxy_url,settings_ciphertext,created_at,updated_at) " +
                "SELECT ?,project_id,description,environment_type,request_timeout,tls_verify,proxy_url," +
                "settings_ciphertext,?,? FROM environment_profile WHERE environment_id=?",
            created.id(), Timestamp.from(Instant.now()), Timestamp.from(Instant.now()), id);
        return get(projectId, created.id());
    }

    @Transactional
    public void delete(String projectId, String id) { environments.delete(projectId, id); }

    public RuntimeProfile runtime(String projectId, String id) {
        var env = environments.get(projectId, id);
        var state = stored(id);
        Map<String, String> variables = new LinkedHashMap<>();
        for (Field field : state.settings.variables()) variables.put(field.name(), field.value());
        List<NetworkConfig.HeaderEntry> headers = new ArrayList<>();
        for (Field field : state.settings.headers())
            headers.add(new NetworkConfig.HeaderEntry(field.name(), interpolate(field.value(), variables)));
        String basicAuth = null;
        Auth auth = state.settings.auth();
        if (auth != null) {
            String value = interpolate(auth.secret(), variables);
            switch (auth.type()) {
                case "bearer" -> headers.add(new NetworkConfig.HeaderEntry("Authorization",
                    value.regionMatches(true, 0, "Bearer ", 0, 7) ? value : "Bearer " + value));
                case "api_key", "custom" -> headers.add(new NetworkConfig.HeaderEntry(auth.headerName(), value));
                case "basic" -> {
                    headers.removeIf(header -> "Authorization".equalsIgnoreCase(header.getName()));
                    basicAuth = auth.username() + ":" + value;
                }
                default -> { }
            }
        }
        return new RuntimeProfile(interpolate(env.baseUrl(), variables), state.timeout(), state.tlsVerify(),
            state.proxy(), headers, basicAuth, state.type());
    }

    public ProbeResult probe(String projectId, String id) {
        RuntimeProfile profile = runtime(projectId, id);
        long started = System.nanoTime();
        try {
            HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create(profile.baseUrl()))
                .timeout(Duration.ofMillis((long) (Math.min(10, profile.requestTimeout() == null ? 5 : profile.requestTimeout()) * 1000)))
                .GET();
            for (var header : profile.headers()) builder.header(header.getName(), header.getValue());
            if (profile.basicAuth() != null) builder.header("Authorization", "Basic " +
                Base64.getEncoder().encodeToString(profile.basicAuth().getBytes(StandardCharsets.UTF_8)));
            var response = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5))
                .followRedirects(HttpClient.Redirect.NEVER).build()
                .send(builder.build(), HttpResponse.BodyHandlers.discarding());
            return new ProbeResult(true, response.statusCode(), elapsed(started), null);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return new ProbeResult(false, null, elapsed(started), "Connection check interrupted");
        } catch (Exception e) {
            return new ProbeResult(false, null, elapsed(started), e.getClass().getSimpleName());
        }
    }

    private long elapsed(long started) { return Duration.ofNanos(System.nanoTime() - started).toMillis(); }

    private ProfileDto view(EnvironmentService.EnvironmentDto env, Stored stored, boolean isDefault) {
        Auth auth = stored.settings.auth();
        return new ProfileDto(env.id(), env.projectId(), env.name(), env.baseUrl(), stored.description(),
            stored.type(), stored.timeout(), stored.tlsVerify(), stored.proxy(),
            stored.settings.headers().stream().map(this::fieldView).toList(),
            stored.settings.variables().stream().map(this::fieldView).toList(),
            auth == null ? "none" : auth.type(), auth == null ? null : auth.headerName(),
            auth == null ? null : auth.username(), auth != null && auth.secret() != null && !auth.secret().isBlank(),
            isDefault,
            env.createdAt(), env.updatedAt());
    }

    private FieldView fieldView(Field field) {
        return new FieldView(field.name(), field.sensitive() ? null : field.value(),
            field.sensitive(), field.value() != null && !field.value().isBlank());
    }

    private Stored empty() { return new Stored(null, "test", 5.0, true, null,
        new Settings(List.of(), List.of(), null)); }

    private Stored stored(String id) {
        var values = jdbc.query("SELECT * FROM environment_profile WHERE environment_id=?", (rs, row) -> {
            try {
                String raw = rs.getString("settings_ciphertext");
                Settings settings = raw == null ? empty().settings() :
                    mapper.readValue(cipher.decrypt(raw), Settings.class);
                return new Stored(rs.getString("description"), rs.getString("environment_type"),
                    rs.getObject("request_timeout", Double.class), rs.getBoolean("tls_verify"),
                    rs.getString("proxy_url"), settings);
            } catch (Exception e) { throw new IllegalStateException("Stored environment profile is invalid", e); }
        }, id);
        return values.isEmpty() ? empty() : values.get(0);
    }

    private void write(String id, String projectId, Input input, Stored old) {
        List<Field> headers = mergeFields(input.headers(), old.settings.headers(), false);
        List<Field> variables = mergeFields(input.variables(), old.settings.variables(), true);
        Auth auth = mergeAuth(input.auth(), old.settings.auth());
        Map<String, String> values = new LinkedHashMap<>();
        variables.forEach(field -> values.put(field.name(), field.value()));
        String effectiveUrl = interpolate(input.baseUrl(), values);
        try {
            URI resolved = URI.create(effectiveUrl);
            if (!Set.of("http", "https").contains(resolved.getScheme()) || resolved.getHost() == null || resolved.getUserInfo() != null)
                bad("Environment variables must resolve to a valid Base URL");
        } catch (IllegalArgumentException e) { bad("Environment variables must resolve to a valid Base URL"); }
        headers.forEach(field -> interpolate(field.value(), values));
        if (auth != null) interpolate(auth.secret(), values);
        Settings settings = new Settings(headers, variables, auth);
        String json;
        try { json = mapper.writeValueAsString(settings); }
        catch (Exception e) { throw new IllegalStateException("Could not serialize environment profile", e); }
        Timestamp now = Timestamp.from(Instant.now());
        jdbc.update("INSERT INTO environment_profile (environment_id,project_id,description,environment_type," +
                "request_timeout,tls_verify,proxy_url,settings_ciphertext,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?) " +
                "ON DUPLICATE KEY UPDATE description=VALUES(description),environment_type=VALUES(environment_type)," +
                "request_timeout=VALUES(request_timeout),tls_verify=VALUES(tls_verify),proxy_url=VALUES(proxy_url)," +
                "settings_ciphertext=VALUES(settings_ciphertext),updated_at=VALUES(updated_at)",
            id, projectId, input.description(), input.environmentType() == null ? old.type() : input.environmentType(),
            input.requestTimeout() == null ? old.timeout() : input.requestTimeout(),
            input.tlsVerify() == null ? old.tlsVerify() : input.tlsVerify(),
            input.proxyUrl() == null ? old.proxy() : input.proxyUrl().isBlank() ? null : input.proxyUrl(),
            cipher.encrypt(json), now, now);
    }

    private List<Field> mergeFields(List<FieldInput> input, List<Field> old, boolean variable) {
        if (input == null) return old;
        Map<String, Field> existing = new LinkedHashMap<>();
        old.forEach(field -> existing.put(field.name().toLowerCase(Locale.ROOT), field));
        List<Field> result = new ArrayList<>();
        for (FieldInput field : input) {
            if (field.name() == null || field.name().isBlank()) bad("Header or variable name is required");
            String name = field.name().trim();
            if (!(variable ? name.matches("[A-Za-z_][A-Za-z0-9_]{0,63}") :
                    name.matches("[A-Za-z0-9-]{1,100}"))) bad("Invalid header or variable name");
            Field previous = existing.get(name.toLowerCase(Locale.ROOT));
            String value = field.value() == null || field.value().isEmpty() ?
                previous == null ? null : previous.value() : field.value();
            if (value == null) bad("Value is required for " + name);
            if (value.length() > 4096 || value.contains("\n") || value.contains("\r")) bad("Invalid value for " + name);
            boolean sensitive = Boolean.TRUE.equals(field.sensitive()) ||
                name.toLowerCase(Locale.ROOT).matches(".*(authorization|cookie|token|secret|api[-_]?key|password).*" ) ||
                (previous != null && previous.sensitive());
            result.add(new Field(name, value, sensitive));
        }
        if (result.size() > 30) bad("Too many headers or variables");
        return result;
    }

    private Auth mergeAuth(AuthInput input, Auth old) {
        if (input == null) return old;
        String type = input.type() == null ? "none" : input.type().toLowerCase(Locale.ROOT);
        if (!AUTH_TYPES.contains(type)) bad("Unsupported authentication type");
        if ("none".equals(type)) return null;
        String value = input.secret() == null || input.secret().isBlank() ?
            old != null && type.equals(old.type()) ? old.secret() : null : input.secret().trim();
        if (value == null || value.isBlank() || value.length() > 4096 || value.contains("\n"))
            bad("Authentication value is required");
        String header = "bearer".equals(type) ? "Authorization" : input.headerName();
        if ("api_key".equals(type) || "custom".equals(type)) {
            if (header == null || !header.matches("[A-Za-z0-9-]{1,100}")) bad("Authentication header name is required");
        }
        String username = "basic".equals(type) ? input.username() : null;
        if ("basic".equals(type) && (username == null || username.isBlank())) bad("Basic Auth username is required");
        return new Auth(type, header, username, value);
    }

    private void validate(Input input) {
        if (input == null || input.name() == null || input.name().isBlank() || input.name().length() > 255)
            bad("Environment name is required");
        if (input.baseUrl() == null || input.baseUrl().isBlank()) bad("Base URL is required");
        if (input.environmentType() != null && !TYPES.contains(input.environmentType())) bad("Invalid environment type");
        if (input.requestTimeout() != null && (input.requestTimeout() < 0.1 || input.requestTimeout() > 120))
            bad("Request timeout must be 0.1–120 seconds");
        if (input.description() != null && input.description().length() > 2000) bad("Description is too long");
        if (input.proxyUrl() != null && !input.proxyUrl().isBlank()) {
            try {
                URI uri = URI.create(input.proxyUrl());
                if (!Set.of("http", "https").contains(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null)
                    bad("Proxy URL must be http(s) without embedded credentials");
            } catch (IllegalArgumentException e) { bad("Invalid proxy URL"); }
        }
    }

    private String interpolate(String input, Map<String, String> variables) {
        if (input == null) return null;
        Matcher matcher = VARIABLE.matcher(input);
        StringBuffer output = new StringBuffer();
        while (matcher.find()) {
            String value = variables.get(matcher.group(1));
            if (value == null) bad("Environment variable is not defined: " + matcher.group(1));
            matcher.appendReplacement(output, Matcher.quoteReplacement(value));
        }
        matcher.appendTail(output);
        return output.toString();
    }

    private void bad(String message) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, message); }
}
