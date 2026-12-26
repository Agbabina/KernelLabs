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

/** Talks to any service that accepts OpenAI-style chat requests. Gemini is the default. */
@Service
public class ChatProvider implements IAiProvider {
    private final String url;
    private final String apiKey;
    private final String model;
    private final RestClient client;

    public ChatProvider(@Value("${ai.url}") String url,
                        @Value("${ai.api-key:}") String apiKey,
                        @Value("${ai.model}") String model) {
        this.url = url;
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
            throw new IllegalStateException("AI key is not set. Set GEMINI_API_KEY and restart the backend.");
        }
        var body = Map.of(
                "model", model,
                "messages", List.of(
                        Map.of("role", "system", "content", systemPrompt),
                        Map.of("role", "user", "content", userPrompt)));

        Map<?, ?> reply;
        try {
            reply = client.post()
                .uri(url)
                .header("Authorization", "Bearer " + apiKey)
                .header("Accept-Encoding", "identity")
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(Map.class);
        } catch (HttpClientErrorException.TooManyRequests e) {
            throw new IllegalStateException("AI rate limit reached. Wait a minute and retry; if it continues, today's free quota is used up.");
        } catch (HttpClientErrorException e) {
            throw new IllegalStateException("AI request rejected (HTTP " + e.getStatusCode().value() + "). Check the API key and model name.");
        }

        if (reply != null && reply.get("choices") instanceof List<?> choices && !choices.isEmpty()
                && choices.get(0) instanceof Map<?, ?> choice
                && choice.get("message") instanceof Map<?, ?> message
                && message.get("content") instanceof String content) {
            return content;
        }
        throw new IllegalStateException("Unexpected reply from the AI service");
    }
}
