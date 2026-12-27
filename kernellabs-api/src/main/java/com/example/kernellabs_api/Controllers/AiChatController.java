package com.example.kernellabs_api.Controllers;

import com.example.kernellabs_api.Services.FreeModelRouter;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/ai")
@CrossOrigin(origins = "*")
public class AiChatController {
    private static final int MAX_MESSAGES = 40;
    private static final int MAX_MESSAGE_CHARACTERS = 50_000;

    private final FreeModelRouter router;

    public AiChatController(FreeModelRouter router) {
        this.router = router;
    }

    @PostMapping("/chat")
    public ResponseEntity<?> chat(@RequestBody Map<String, Object> incomingRequest) {
        Object messagesValue = incomingRequest.get("messages");
        if (!(messagesValue instanceof List<?> messages) || messages.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Missing or empty 'messages' array"));
        }
        if (messages.size() > MAX_MESSAGES) {
            return ResponseEntity.badRequest().body(Map.of("error", "Too many messages"));
        }

        var conversation = new ArrayList<Map<String, String>>();
        int totalCharacters = 0;
        for (Object item : messages) {
            if (!(item instanceof Map<?, ?> message)
                    || !(message.get("role") instanceof String role)
                    || !(message.get("content") instanceof String content)
                    || !(role.equals("user") || role.equals("assistant"))
                    || content.isBlank()) {
                return ResponseEntity.badRequest().body(Map.of(
                        "error", "Each message must have a non-empty content and a 'user' or 'assistant' role"));
            }
            totalCharacters += content.length();
            if (totalCharacters > MAX_MESSAGE_CHARACTERS) {
                return ResponseEntity.badRequest().body(Map.of("error", "Messages are too long"));
            }
            conversation.add(Map.of("role", role, "content", content));
        }

        try {
            return ResponseEntity.ok(router.chat(conversation));
        } catch (IllegalStateException ex) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("error", "All configured free AI providers are unavailable. Please retry shortly."));
        }
    }
}
