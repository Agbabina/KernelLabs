package com.example.kernellabs_api.Services;

import com.example.kernellabs_api.Interfaces.IAiProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.HttpClientErrorException;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.List;
import java.util.Map;

@Service
public class OpenRouterProvider implements IAiProvider {
    private final String apiKey;
    private final String model;
    private final RestClient client;

    public OpenRouterProvider(@Value("${openrouter.api-key:}") String apiKey,
                              @Value("${openrouter.model:openrouter/free}") String model) {
        this.apiKey = apiKey;
        this.model = model;
        var http = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(Duration.ofSeconds(10))
                .build();
        var factory = new JdkClientHttpRequestFactory(http);
        this.client = RestClient.builder().requestFactory(factory).build();
    }

    @Override
    public String complete(String systemPrompt, String userPrompt) {
        if (apiKey.isBlank()) {
            throw new IllegalStateException("OPENROUTER_API_KEY is not set");
        }
        var body = Map.of(
                "model", model,
                "messages", List.of(
                        Map.of("role", "system", "content", systemPrompt),
                        Map.of("role", "user", "content", userPrompt)));

        Map<?, ?> reply;
        try {
            reply = client.post()
                .uri("https://openrouter.ai/api/v1/chat/completions")
                .header("Authorization", "Bearer " + apiKey)
                .header("Accept-Encoding", "identity")
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(Map.class);
        } catch (HttpClientErrorException.TooManyRequests e) {
            throw new IllegalStateException("OpenRouter rate limit reached. The free model daily quota is exhausted; wait for its reset or configure a model with available credits.");
        } catch (HttpClientErrorException e) {
            throw new IllegalStateException("OpenRouter rejected the request (HTTP " + e.getStatusCode().value() + "). Check the model and API account.");
        }

        if (reply != null && reply.get("choices") instanceof List<?> choices && !choices.isEmpty()
                && choices.get(0) instanceof Map<?, ?> choice
                && choice.get("message") instanceof Map<?, ?> message
                && message.get("content") instanceof String content) {
            return content;
        }
        throw new IllegalStateException("Unexpected reply from OpenRouter");
    }
}
