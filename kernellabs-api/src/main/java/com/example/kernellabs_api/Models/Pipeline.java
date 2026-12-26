package com.example.kernellabs_api.Models;

import java.util.List;

public record Pipeline(List<Card> nodes, List<Link> edges) {
    public record Card(String id, String type, Position position, CardData data) {}
    public record Position(double x, double y) {}
    public record CardData(String kind, String text) {}
    public record Link(String id, String source, String target) {}
}
