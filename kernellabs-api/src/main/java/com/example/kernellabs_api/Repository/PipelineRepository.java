package com.example.kernellabs_api.Repository;

import com.example.kernellabs_api.Interfaces.IPipelineRepository;
import com.example.kernellabs_api.Models.Pipeline;
import org.springframework.stereotype.Repository;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

@Repository
public class PipelineRepository implements IPipelineRepository {
    private final Map<String, Pipeline> store = new ConcurrentHashMap<>();

    @Override
    public void save(String id, Pipeline pipeline) {
        store.put(id, pipeline);
    }

    @Override
    public Optional<Pipeline> find(String id) {
        return Optional.ofNullable(store.get(id));
    }
}
