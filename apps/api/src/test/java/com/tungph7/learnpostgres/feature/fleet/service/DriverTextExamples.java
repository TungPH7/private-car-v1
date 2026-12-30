package com.tungph7.learnpostgres.feature.fleet.service;

import java.nio.file.Path;
import java.util.List;

import tools.jackson.databind.json.JsonMapper;

/**
 * {@code e2e/contract/driver-text-examples.json}: chữ về tài xế được nhận và bị từ chối, một bộ cho
 * test của api và của admin (NFR8 của PCAR-154).
 */
record DriverTextExamples(List<String> about, List<Example> texts, List<Example> firstNames) {

  record Example(String name, String text, boolean accepted) {}

  static DriverTextExamples read() {
    return JsonMapper.shared()
        .readValue(
            Path.of("..", "..", "e2e", "contract", "driver-text-examples.json").toFile(),
            DriverTextExamples.class);
  }
}
