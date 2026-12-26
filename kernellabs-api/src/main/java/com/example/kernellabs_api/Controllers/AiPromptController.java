package com.example.kernellabs_api.Controllers;

import com.example.kernellabs_api.Models.PromptRequest;
import com.example.kernellabs_api.Models.PromptResponse;
import com.example.kernellabs_api.Services.AiPromptService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/ai")
public class AiPromptController {
    private final AiPromptService service;

    public AiPromptController(AiPromptService service) {
        this.service = service;
    }

    @PostMapping("/run")
    public PromptResponse run(@RequestBody PromptRequest request) {
        return service.run(request);
    }
}
