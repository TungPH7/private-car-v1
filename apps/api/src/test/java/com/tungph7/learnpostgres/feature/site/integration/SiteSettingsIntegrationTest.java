package com.tungph7.learnpostgres.feature.site.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * {@code GET /api/v1/site-settings} end-to-end trên Postgres thật: dòng V21, bộ lọc của
 * SecurityConfig, hình JSON của API Contract "Cài đặt site" (docs/specs/PCAR-8/plan.md).
 */
@SpringBootTest
@AutoConfigureMockMvc
class SiteSettingsIntegrationTest extends AbstractContainerBaseTest {

  private static final String PATH = "/api/v1/site-settings";

  @Autowired MockMvc mockMvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcClient jdbc;
  @Autowired PlatformTransactionManager transactionManager;

  @AfterEach
  void restoreTheSeedOfV21() {
    commit(
        """
        UPDATE app.site_settings
        SET brand_name = 'Lantern Drivers', holiday_theme_code = 'default',
            whatsapp_number = NULL, zalo_number = NULL, phone_number = NULL,
            messenger_id = NULL, kakaotalk_id = NULL, line_id = NULL
        WHERE id = 1
        """);
  }

  @Test
  void get_withoutAToken_givesTheSettingsOfTheContract() throws Exception {
    JsonNode body = read(get(PATH));

    assertThat(body.propertyNames())
        .containsExactlyInAnyOrder("brandName", "holidayTheme", "contactChannels", "updatedAt");
    assertThat(body.get("brandName").asString()).isEqualTo("Lantern Drivers");
    assertThat(body.get("holidayTheme").asString()).isEqualTo("default");
    assertThat(body.get("contactChannels").isObject()).isTrue();
    assertThat(body.get("contactChannels").isEmpty()).isTrue();
  }

  @Test
  void get_givesUpdatedAtAsAnIso8601InstantInUtc() throws Exception {
    String updatedAt = read(get(PATH)).get("updatedAt").asString();

    assertThat(updatedAt).endsWith("Z");
    assertThat(Instant.parse(updatedAt)).isBefore(Instant.now().plusSeconds(60));
  }

  @Test
  void get_listsOnlyTheChannelsThatHaveAValue() throws Exception {
    commit(
        """
        UPDATE app.site_settings
        SET whatsapp_number = '15555550100', line_id = 'lanterndrivers.test'
        WHERE id = 1
        """);

    mockMvc
        .perform(get(PATH))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.contactChannels.length()").value(2))
        .andExpect(jsonPath("$.contactChannels.whatsapp").value("15555550100"))
        .andExpect(jsonPath("$.contactChannels.line").value("lanterndrivers.test"))
        .andExpect(jsonPath("$.contactChannels.zalo").doesNotExist())
        .andExpect(jsonPath("$.contactChannels.phone").doesNotExist());
  }

  @Test
  void get_withEveryChannel_namesThemAsTheContractDoes() throws Exception {
    commit(
        """
        UPDATE app.site_settings
        SET whatsapp_number = '15555550100', zalo_number = '15555550101',
            phone_number = '15555550102', messenger_id = 'lanterndrivers.test',
            kakaotalk_id = 'lanterndrivers.test', line_id = 'lanterndrivers.test'
        WHERE id = 1
        """);

    JsonNode channels = read(get(PATH)).get("contactChannels");

    assertThat(channels.propertyNames())
        .containsExactly("whatsapp", "zalo", "messenger", "kakaotalk", "line", "phone");
    assertThat(channels.get("phone").asString()).isEqualTo("15555550102");
  }

  @Test
  void get_readsTheBrandAndTheThemeFromTheDatabase() throws Exception {
    commit(
        "UPDATE app.site_settings SET brand_name = 'Night Lantern',"
            + " holiday_theme_code = 'christmas' WHERE id = 1");

    mockMvc
        .perform(get(PATH))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.brandName").value("Night Lantern"))
        .andExpect(jsonPath("$.holidayTheme").value("christmas"));
  }

  @Test
  void get_answersWithNoCacheAsJson() throws Exception {
    mockMvc
        .perform(get(PATH))
        .andExpect(status().isOk())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
        .andExpect(header().stringValues("Cache-Control", "no-cache"))
        .andExpect(header().string("X-Robots-Tag", "noindex, nofollow"));
  }

  /** Hikari của app tắt auto-commit: câu ghi cần transaction của chính nó để request thấy. */
  private void commit(String sql) {
    new TransactionTemplate(transactionManager)
        .executeWithoutResult(status -> jdbc.sql(sql).update());
  }

  private JsonNode read(MockHttpServletRequestBuilder request) throws Exception {
    return json.readTree(
        mockMvc
            .perform(request)
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString());
  }
}
