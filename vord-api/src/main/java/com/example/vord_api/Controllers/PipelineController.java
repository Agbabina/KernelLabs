package com.example.vord_api.Controllers;

import com.example.vord_api.Models.Pipeline;
import com.example.vord_api.Services.PipelineService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/pipelines")
public class PipelineController {
    private final PipelineService service;

    public PipelineController(PipelineService service) {
        this.service = service;
    }

    @PutMapping("/{id}")
    public Pipeline save(@PathVariable("id") String id, @RequestBody Pipeline pipeline) {
        try {
            return service.save(id, pipeline);
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, e.getMessage());
        }
    }

    @GetMapping("/{id}")
    public Pipeline get(@PathVariable("id") String id) {
        return service.find(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }
}
