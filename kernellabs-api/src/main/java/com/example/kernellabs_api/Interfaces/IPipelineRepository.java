package com.example.kernellabs_api.Interfaces;

import com.example.kernellabs_api.Models.Pipeline;
import java.util.Optional;

public interface IPipelineRepository {
    void save(String id, Pipeline pipeline);
    Optional<Pipeline> find(String id);
}
