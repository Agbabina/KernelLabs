package com.example.vord_api.Services;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Routes chat requests through configured free or free-tier OpenAI-compatible APIs. */
@Service
public class FreeModelRouter {
    private static final Logger log = LoggerFactory.getLogger(FreeModelRouter.class);
    private static final String CHAT_SYSTEM = """
            You are Vord's academic assistant. Help with mathematics, physics, chemistry,
            biology, and other subjects. Explain ideas clearly, adapt to the learner, show
            calculations step by step, and check units and assumptions where relevant.

            Return readable Markdown with KaTeX-compatible LaTeX for mathematical expressions:
            use $...$ inline and $$...$$ for display equations. Do not return a complete TeX
            document or LaTeX source file. For chemical formulas, use Unicode subscripts or
            KaTeX-compatible forms such as \\mathrm{H_2O}; do not use the unsupported \\ce command.
            Be honest about uncertainty and do not invent facts or citations.
            """;

    private static final String GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
    private static final String NVIDIA_URL = "https://integrate.api.nvidia.com/v1/chat/completions";
    private static final String OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

    private final RestClient client = RestClient.builder().requestFactory(timeouts()).build();
    private final List<Provider> providers;

    public FreeModelRouter(
            @Value("${ai.groq.key:}") String groqKey,
            @Value("${ai.nvidia.key1:}") String nvidiaKey1,
            @Value("${ai.nvidia.key2:}") String nvidiaKey2,
            @Value("${ai.openrouter.key:}") String openRouterKey) {
        this.providers = List.of(
                new Provider("Groq", GROQ_URL, groqKey, "openai/gpt-oss-120b"),
                new Provider("NVIDIA-1", NVIDIA_URL, nvidiaKey1, "nvidia/nemotron-3.5-super-vl-120b-a12b"),
                new Provider("NVIDIA-2", NVIDIA_URL, nvidiaKey2, "z-ai/glm-5.3"),
                new Provider("OpenRouter", OPENROUTER_URL, openRouterKey, "openrouter/free"));
    }

    private static SimpleClientHttpRequestFactory timeouts() {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(90));
        return factory;
    }

    /** Used by the existing study pipeline, preserving its action-specific system prompt. */
    public String complete(String systemPrompt, String userPrompt) {
        var messages = new ArrayList<Map<String, String>>();
        messages.add(Map.of("role", "system", "content", CHAT_SYSTEM));
        if (systemPrompt != null && !systemPrompt.isBlank()) {
            messages.add(Map.of("role", "system", "content", systemPrompt));
        }
        messages.add(Map.of("role", "user", "content", userPrompt));
        return request(messages);
    }

    /** Used by the general chat endpoint. Client messages are user/assistant turns only. */
    public Map<?, ?> chat(List<Map<String, String>> conversation) {
        var messages = new ArrayList<Map<String, String>>();
        messages.add(Map.of("role", "system", "content", CHAT_SYSTEM));
        messages.addAll(conversation);
        return requestResponse(messages);
    }

    private String request(List<Map<String, String>> messages) {
        Map<?, ?> response = requestResponse(messages);
        Object choicesValue = response.get("choices");
        if (choicesValue instanceof List<?> choices && !choices.isEmpty()
                && choices.get(0) instanceof Map<?, ?> choice
                && choice.get("message") instanceof Map<?, ?> message
                && message.get("content") instanceof String content
                && !content.isBlank()) {
            return content;
        }
        throw new IllegalStateException("AI provider returned an empty response.");
    }

    private Map<?, ?> requestResponse(List<Map<String, String>> messages) {
        boolean configured = false;
        for (Provider provider : providers) {
            if (provider.apiKey() == null || provider.apiKey().isBlank()) {
                continue;
            }
            configured = true;

            try {
                Map<?, ?> response = client.post()
                        .uri(provider.url())
                        .header("Authorization", "Bearer " + provider.apiKey())
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(Map.of("model", provider.model(), "messages", messages))
                        .retrieve()
                        .body(Map.class);

                if (hasCompletion(response)) {
                    return response;
                }
                log.warn("AI provider {} returned no chat completion; trying the next provider.", provider.name());
            } catch (RestClientResponseException ex) {
                log.warn("AI provider {} returned HTTP {}; trying the next provider.",
                        provider.name(), ex.getStatusCode().value());
            } catch (RestClientException ex) {
                log.warn("AI provider {} could not be reached; trying the next provider.", provider.name());
            }
        }

        if (!configured) {
            throw new IllegalStateException("AI providers are not configured.");
        }
        throw new IllegalStateException("AI providers are unavailable or their free quotas are exhausted.");
    }

    private static boolean hasCompletion(Map<?, ?> response) {
        if (response == null || !(response.get("choices") instanceof List<?> choices) || choices.isEmpty()) {
            return false;
        }
        return choices.get(0) instanceof Map<?, ?> choice
                && choice.get("message") instanceof Map<?, ?> message
                && message.get("content") instanceof String content
                && !content.isBlank();
    }

    private record Provider(String name, String url, String apiKey, String model) {}
}
