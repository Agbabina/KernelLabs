package com.example.kernellabs_api.Services;

import com.example.kernellabs_api.Interfaces.IPipelineRepository;
import com.example.kernellabs_api.Models.Pipeline;
import org.springframework.stereotype.Service;
import java.util.HashSet;
import java.util.Optional;

@Service
public class PipelineService {
    private final IPipelineRepository repository;

    public PipelineService(IPipelineRepository repository) {
        this.repository = repository;
    }

    public Pipeline save(String id, Pipeline pipeline) {
        validate(pipeline);
        repository.save(id, pipeline);
        return pipeline;
    }

    public Optional<Pipeline> find(String id) {
        return repository.find(id);
    }

    private void validate(Pipeline pipeline) {
        if (pipeline.nodes() == null || pipeline.edges() == null) {
            throw new IllegalArgumentException("nodes and edges are required");
        }
        var ids = new HashSet<String>();
        for (var card : pipeline.nodes()) {
            if (card == null || card.id() == null || !ids.add(card.id())) {
                throw new IllegalArgumentException("every card needs a unique id");
            }
        }
        for (var link : pipeline.edges()) {
            if (link == null || link.source() == null || link.target() == null
                    || !ids.contains(link.source()) || !ids.contains(link.target())
                    || link.source().equals(link.target())) {
                throw new IllegalArgumentException("invalid connection");
            }
        }
    }
}
