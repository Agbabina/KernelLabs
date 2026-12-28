package com.example.vord_api.Interfaces;

public interface IAiProvider {
    String complete(String systemPrompt, String userPrompt);
}
