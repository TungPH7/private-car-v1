package com.tungph7.learnpostgres.feature.robots.controller;

import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * AC35, phần api: host của api không cho crawler nào lập chỉ mục. {@code /robots.txt} ở gốc và
 * không version (ADR-0006); header {@code X-Robots-Tag} của mọi response nằm ở {@code
 * SecurityConfig}.
 */
@RestController
public class RobotsController {

  static final String DISALLOW_ALL = "User-agent: *\nDisallow: /\n";

  @GetMapping(value = "/robots.txt", produces = MediaType.TEXT_PLAIN_VALUE)
  public String robots() {
    return DISALLOW_ALL;
  }
}
