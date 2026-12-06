package com.tungph7.learnpostgres.feature.robots.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.head;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;

/**
 * AC35, phần api: {@code /robots.txt} ở gốc, không version (ADR-0006), mở không token, chặn mọi
 * crawler.
 */
@SpringBootTest
@AutoConfigureMockMvc
class RobotsControllerIntegrationTest extends AbstractContainerBaseTest {

  @Autowired MockMvc mockMvc;

  @Test
  void robots_txt_is_open_without_a_token_and_disallows_every_crawler() throws Exception {
    mockMvc
        .perform(get("/robots.txt"))
        .andExpect(status().isOk())
        .andExpect(content().contentTypeCompatibleWith(MediaType.TEXT_PLAIN))
        .andExpect(content().string("User-agent: *\nDisallow: /\n"));
  }

  @Test
  void robots_txt_answers_head_without_a_token() throws Exception {
    mockMvc.perform(head("/robots.txt")).andExpect(status().isOk());
  }

  @Test
  void robots_txt_carries_the_noindex_header() throws Exception {
    mockMvc
        .perform(get("/robots.txt"))
        .andExpect(header().string("X-Robots-Tag", "noindex, nofollow"));
  }
}
