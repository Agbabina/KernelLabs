package com.example.vord_api.Interfaces;

import com.example.vord_api.Models.Pipeline;
import java.util.Optional;

public interface IPipelineRepository {
    void save(String id, Pipeline pipeline);
    Optional<Pipeline> find(String id);
}
