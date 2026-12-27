package com.example.kernellabs_api.Services;

import com.example.kernellabs_api.Interfaces.IAiProvider;
import org.springframework.stereotype.Service;

/** Adapter used by the existing study pipeline. */
@Service
public class ChatProvider implements IAiProvider {
    private final FreeModelRouter router;

    public ChatProvider(FreeModelRouter router) {
        this.router = router;
    }

    @Override
    public String complete(String systemPrompt, String userPrompt) {
        return router.complete(systemPrompt, userPrompt);
    }
}
