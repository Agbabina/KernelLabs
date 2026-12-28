package com.example.vord_api.Models;

import java.util.List;

public record PromptRequest(
        String prompt,
        List<String> inputs,
        String action,
        String studyLevel) {}
