package com.schemathesis.service;

import com.schemathesis.config.SchemathesisProperties;
import com.schemathesis.model.domain.Run;
import com.schemathesis.model.domain.RunStatus;
import com.schemathesis.model.domain.RunStats;
import com.schemathesis.model.dto.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;

import java.io.*;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

/**
 * 调用 Schemathesis CLI（st run）执行模糊测试，并管理 Run 状态与报告目录。
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class SchemathesisCliRunner {

    private final SchemathesisProperties properties;
    private final RunStore runStore;
    private final JUnitReportParser junitReportParser;

    @EventListener(ApplicationReadyEvent.class)
    public void reconcileInterruptedRuns() {
        int count = runStore.markInterruptedRuns();
        if (count > 0) log.warn("Marked {} interrupted runs as ERROR after backend startup", count);
    }

    /**
     * 异步启动一次执行。立即返回 runId，实际执行在后台进行。
     */
    @Async
    public void startRunAsync(String runId, String planId, String planName, TestPlanConfig config) {
        Path reportDir = Path.of(properties.getReportDir()).resolve(runId);
        try {
            Files.createDirectories(reportDir);
        } catch (IOException e) {
            log.warn("Create report dir failed: {}", e.getMessage());
        }
        runStore.updateRun(runId, run -> {
            run.setStatus(RunStatus.RUNNING);
            run.setReportDir(reportDir.toAbsolutePath().toString());
        });

        StringBuilder output = new StringBuilder();
        try {
            List<String> command = buildCommand(config, reportDir);
            log.info("Executing Schemathesis runId={} with {} arguments", runId, command.size());
            ProcessBuilder pb = new ProcessBuilder(command);
            pb.redirectErrorStream(true);
            pb.directory(reportDir.toFile());
            Process process = pb.start();
            Thread outputReader = new Thread(() -> {
                try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                    process.getInputStream(), java.nio.charset.StandardCharsets.UTF_8))) {
                    String line;
                    long lastUpdate = 0;
                    while ((line = reader.readLine()) != null) {
                        output.append(line).append("\n");
                        if (output.length() > 20_000) output.delete(0, 10_000);
                        long now = System.currentTimeMillis();
                        if (now - lastUpdate >= 1000) {
                            String currentTail = tailOutput(output, 2000);
                            runStore.updateRun(runId, run -> run.setLogTail(currentTail));
                            lastUpdate = now;
                        }
                    }
                } catch (IOException e) {
                    log.warn("Could not read Schemathesis output for runId={}: {}", runId, e.getMessage());
                }
            }, "schemathesis-output-" + runId);
            outputReader.setDaemon(true);
            outputReader.start();
            boolean timedOut = false;
            if (properties.getRunTimeoutSeconds() > 0) {
                timedOut = !process.waitFor(properties.getRunTimeoutSeconds(), TimeUnit.SECONDS);
                if (timedOut) {
                    process.destroyForcibly();
                    process.waitFor(5, TimeUnit.SECONDS);
                }
            } else {
                process.waitFor();
            }
            outputReader.join(5000);

            Instant finishedAt = Instant.now();
            RunStatus status;
            RunStats stats = new RunStats(0, 0, 0, 0, 0);

            if (timedOut) {
                status = RunStatus.CANCELLED;
                log.warn("[Schemathesis] runId={} 执行超时被取消", runId);
            } else {
                int exitCode = process.exitValue();
                // 解析 JUnit 报告路径，先去重再解析统计
                Path junitPath = JUnitReportParser.resolveJunitReportPath(reportDir);
                if (junitPath != null) {
                    junitReportParser.deduplicateReport(junitPath);
                    try {
                        RunStats parsed = junitReportParser.parseStats(junitPath);
                        if (parsed != null) stats = parsed;
                    } catch (Exception e) {
                        log.debug("Parse JUnit stats failed: {}", e.getMessage());
                    }
                }
                status = determineStatus(exitCode, stats, junitPath != null);
                log.info("[Schemathesis] runId={} finished exitCode={} status={} tests={}",
                    runId, exitCode, status, stats.getTotal());
            }

            final RunStatus finalStatus = status;
            final RunStats finalStats = stats;
            final int generatedCases = parseGeneratedCases(output);
            final String logTailStr = output.length() > 2000
                    ? output.substring(output.length() - 2000) : output.toString();
            runStore.updateRun(runId, run -> {
                run.setStatus(finalStatus);
                run.setFinishedAt(finishedAt);
                run.setDurationSeconds(run.getStartedAt() != null
                    ? (double) (finishedAt.getEpochSecond() - run.getStartedAt().getEpochSecond())
                    : null);
                run.setStats(finalStats);
                run.setGeneratedCases(generatedCases);
                run.setLogTail(logTailStr);
            });
        } catch (Exception e) {
            log.error("[Schemathesis] runId={} 执行过程异常（如 st 未安装、进程启动失败等）: {}", runId, e.getMessage(), e);
            String tail = output.length() > 0 ? tailOutput(output, 1500) : "";
            String logTail = tail + (tail.isEmpty() ? "" : "\n") + "Exception: " + e.getMessage();
            runStore.updateRun(runId, run -> {
                run.setStatus(RunStatus.ERROR);
                run.setFinishedAt(Instant.now());
                run.setLogTail(logTail);
            });
        }
    }

    private static String tailOutput(StringBuilder sb, int maxChars) {
        if (sb == null || sb.length() == 0) return "(无输出)";
        String s = sb.length() > maxChars ? sb.substring(sb.length() - maxChars) : sb.toString();
        return s.isEmpty() ? "(空)" : s;
    }

    static RunStatus determineStatus(int exitCode, RunStats stats, boolean hasReport) {
        if (!hasReport || exitCode > 1 || exitCode < 0) return RunStatus.ERROR;
        if (exitCode == 1 || stats.getFailed() > 0 || stats.getError() > 0) return RunStatus.FAILED;
        return RunStatus.PASSED;
    }

    static int parseGeneratedCases(CharSequence output) {
        java.util.regex.Matcher matcher = java.util.regex.Pattern.compile("\\b(\\d+) generated\\b").matcher(output);
        int count = 0;
        while (matcher.find()) count = Integer.parseInt(matcher.group(1));
        return count;
    }

    /**
     * 构建命令行参数，顺序为：uvx schemathesis run &lt;SCHEMA&gt; --header '...' --checks all --report junit ...
     */
    public List<String> buildCommand(TestPlanConfig config, Path reportDir) {
        List<String> args = new ArrayList<>();
        String cli = properties.getCliCommand();
        if (cli.contains(" ")) {
            args.addAll(Arrays.asList(cli.split(" ")));
        } else {
            args.add(cli);
        }
        args.add("run");

        String schema = resolveSchema(config);
        if (schema == null || schema.isBlank()) {
            throw new IllegalArgumentException("Schema URL or path is required");
        }

        // 1. schema 放在 run 之后、其余选项之前
        args.add(schema);

        // 2. --header 'Name: Value'（每个 header 两个参数）
        addHeaders(args, config.getNetwork());

        // 3. --checks
        if (config.getChecks() != null && !config.getChecks().isEmpty()) {
            args.add("--checks");
            args.add(String.join(",", config.getChecks()));
        } else {
            args.add("--checks");
            args.add("all");
        }

        // 4. --report junit，并指定输出路径（uvx schemathesis 支持时报告会写入 reportDir）
        args.add("--report");
        args.add("junit");
        args.add("--report-dir");
        args.add(reportDir.toAbsolutePath().toString());
        args.add("--report-junit-path");
        args.add(reportDir.resolve("junit.xml").toAbsolutePath().toString());

        // 5. --base-url（若配置了）
        if (config.getBaseUrl() != null && !config.getBaseUrl().isBlank()) {
            args.add("--url");
            args.add(config.getBaseUrl());
        }

        // 6. 其余选项
        addOptional(args, "--workers", config.getWorkers(), Object::toString);
        addList(args, "--phases", config.getPhases(), ",");
        addWarnings(args, config.getWarnings());
        addList(args, "--suppress-health-check", config.getSuppressHealthCheck(), ",");
        addList(args, "--exclude-checks", config.getExcludeChecks(), ",");
        addOptional(args, "--max-failures", config.getMaxFailures(), Object::toString);
        if (Boolean.TRUE.equals(config.getContinueOnFailure())) args.add("--continue-on-failure");
        addOptional(args, "--max-response-time", config.getMaxResponseTime(), Object::toString);
        addOptional(args, "--wait-for-schema", config.getWaitForSchema(), Object::toString);

        addFilters(args, config.getFilters());
        addNetworkOther(args, config.getNetwork());
        addGeneration(args, config.getGeneration());
        if (config.getReport() != null) {
            ReportConfig report = config.getReport();
            if (report.getReport() != null && !report.getReport().isEmpty()) {
                Set<String> formats = new LinkedHashSet<>(report.getReport());
                formats.add("junit");
                args.set(args.indexOf("--report") + 1, String.join(",", formats));
            }
            addOptional(args, "--output-sanitize", report.getOutputSanitize(), Object::toString);
            addOptional(args, "--output-truncate", report.getOutputTruncate(), Object::toString);
        }

        return args;
    }

    /** 仅添加 --header 'Name: Value' 参数（供 uvx schemathesis 等） */
    private void addHeaders(List<String> args, NetworkConfig n) {
        if (n == null || n.getHeaders() == null) return;
        for (NetworkConfig.HeaderEntry e : n.getHeaders()) {
            if (e.getName() != null && !e.getName().isBlank()) {
                String value = e.getValue() != null ? e.getValue() : "";
                args.add("--header");
                args.add(e.getName().trim() + ": " + value);
            }
        }
    }

    private String resolveSchema(TestPlanConfig config) {
        if (config == null || config.getSchema() == null) return null;
        SchemaSource s = config.getSchema();
        if ("url".equals(s.getType())) return s.getUrl();
        if ("file".equals(s.getType()) && s.getFileId() != null) {
            if (!s.getFileId().matches("[0-9a-fA-F-]{36}\\.(json|yaml|yml)"))
                throw new IllegalArgumentException("Invalid schema file ID");
            return Path.of(properties.getUploadDir()).toAbsolutePath().resolve(s.getFileId()).toString();
        }
        return null;
    }

    private static void addOptional(List<String> args, String flag, Object value,
                                    java.util.function.Function<Object, String> fn) {
        if (value == null) return;
        args.add(flag);
        args.add(fn.apply(value));
    }

    private static void addList(List<String> args, String flag, List<String> list, String delimiter) {
        if (list == null || list.isEmpty()) return;
        args.add(flag);
        args.add(String.join(delimiter, list));
    }

    private static void addRepeated(List<String> args, String flag, List<String> list) {
        if (list == null) return;
        for (String value : list) {
            if (value != null && !value.isBlank()) {
                args.add(flag);
                args.add(value);
            }
        }
    }

    private static void addWarnings(List<String> args, Object warnings) {
        if (warnings == null) return;
        args.add("--warnings");
        if (warnings instanceof String s && "off".equals(s)) {
            args.add("off");
        } else if (warnings instanceof List<?> list) {
            args.add(String.join(",", list.stream().map(Object::toString).toList()));
        } else {
            args.add(warnings.toString());
        }
    }

    private void addFilters(List<String> args, FilterConfig f) {
        if (f == null) return;
        addRepeated(args, "--include-path", f.getIncludePath());
        addRepeated(args, "--include-method", f.getIncludeMethod());
        addRepeated(args, "--include-tag", f.getIncludeTag());
        addRepeated(args, "--include-operation-id", f.getIncludeOperationId());
        addRepeated(args, "--exclude-path", f.getExcludePath());
        addRepeated(args, "--exclude-method", f.getExcludeMethod());
        addRepeated(args, "--exclude-tag", f.getExcludeTag());
        addRepeated(args, "--exclude-operation-id", f.getExcludeOperationId());
        addOptional(args, "--include-path-regex", f.getIncludePathRegex(), Object::toString);
        addOptional(args, "--include-method-regex", f.getIncludeMethodRegex(), Object::toString);
        addOptional(args, "--include-tag-regex", f.getIncludeTagRegex(), Object::toString);
        addOptional(args, "--include-operation-id-regex", f.getIncludeOperationIdRegex(), Object::toString);
        addOptional(args, "--exclude-path-regex", f.getExcludePathRegex(), Object::toString);
        addOptional(args, "--exclude-method-regex", f.getExcludeMethodRegex(), Object::toString);
        addOptional(args, "--exclude-tag-regex", f.getExcludeTagRegex(), Object::toString);
        addOptional(args, "--exclude-operation-id-regex", f.getExcludeOperationIdRegex(), Object::toString);
        addOptional(args, "--include-by", f.getIncludeBy(), Object::toString);
        addOptional(args, "--exclude-by", f.getExcludeBy(), Object::toString);
        if (Boolean.TRUE.equals(f.getExcludeDeprecated())) args.add("--exclude-deprecated");
    }

    /** 添加 network 中除 headers 外的选项（headers 已在 addHeaders 中按 --header 添加） */
    private void addNetworkOther(List<String> args, NetworkConfig n) {
        if (n == null) return;
        addOptional(args, "--auth", n.getAuth(), Object::toString);
        addOptional(args, "--proxy", n.getProxy(), Object::toString);
        addOptional(args, "--tls-verify", n.getTlsVerify(), Object::toString);
        addOptional(args, "--rate-limit", n.getRateLimit(), Object::toString);
        addOptional(args, "--max-redirects", n.getMaxRedirects(), Object::toString);
        addOptional(args, "--request-timeout", n.getRequestTimeout(), Object::toString);
        addOptional(args, "--request-cert", n.getRequestCert(), Object::toString);
        addOptional(args, "--request-cert-key", n.getRequestCertKey(), Object::toString);
    }

    private void addGeneration(List<String> args, GenerationConfig g) {
        if (g == null) return;
        addOptional(args, "--mode", g.getMode(), Object::toString);
        addOptional(args, "--max-examples", g.getMaxExamples(), Object::toString);
        addOptional(args, "--seed", g.getSeed(), Object::toString);
        if (Boolean.TRUE.equals(g.getNoShrink())) args.add("--no-shrink");
        if (Boolean.TRUE.equals(g.getGenerationDeterministic())) args.add("--generation-deterministic");
        addOptional(args, "--generation-allow-x00", g.getGenerationAllowX00(), Object::toString);
        addOptional(args, "--generation-codec", g.getGenerationCodec(), Object::toString);
        addOptional(args, "--generation-with-security-parameters", g.getGenerationWithSecurityParameters(), Object::toString);
        if (Boolean.TRUE.equals(g.getGenerationUniqueInputs())) args.add("--generation-unique-inputs");
        addOptional(args, "--generation-database", g.getGenerationDatabase(), Object::toString);
    }
}
