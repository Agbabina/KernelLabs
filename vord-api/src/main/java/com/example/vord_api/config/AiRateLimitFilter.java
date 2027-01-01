package com.example.vord_api.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** In-memory limits for one server instance: per address per minute, and a daily total. */
@Component
@Order(Ordered.LOWEST_PRECEDENCE)
public class AiRateLimitFilter extends OncePerRequestFilter {
    @Value("${app.ai.per-minute:10}") private int perMinute;
    @Value("${app.ai.per-day:500}") private int perDay;
    private final Map<String, Integer> recent = new HashMap<>();
    private long minute;
    private LocalDate day;
    private int today;

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getMethod().equals("POST") || !request.getRequestURI().contains("/api/ai/");
    }

    private synchronized boolean allow(String address) {
        long now = System.currentTimeMillis() / 60_000;
        if (now != minute) { minute = now; recent.clear(); }
        if (!LocalDate.now().equals(day)) { day = LocalDate.now(); today = 0; }
        if (today >= perDay || recent.merge(address, 1, Integer::sum) > perMinute) return false;
        today++;
        return true;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (allow(request.getRemoteAddr())) { chain.doFilter(request, response); return; }
        String origin = request.getHeader("Origin");
        if (origin != null && java.util.Arrays.asList(origins).contains(origin)) {
            response.setHeader("Access-Control-Allow-Origin", origin);
        }
        response.setStatus(429);
        response.setContentType("application/json");
        response.getWriter().write("{\"message\":\"AI limit reached. Please try again later.\"}");
    }

    @Value("${app.cors.origins:http://localhost:5173,http://127.0.0.1:5173,http://localhost:1420,tauri://localhost,http://tauri.localhost}")
    private String[] origins;
}
