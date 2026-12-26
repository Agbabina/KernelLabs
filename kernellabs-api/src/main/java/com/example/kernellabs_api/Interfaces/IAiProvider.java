package com.example.kernellabs_api.Interfaces;

public interface IAiProvider {
    String complete(String systemPrompt, String userPrompt);
}
