package com.tungph7.learnpostgres.feature.infopage.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Consumer;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.output.MigrateResult;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;
import com.tungph7.learnpostgres.feature.infopage.dto.InfoPageTranslation;
import com.tungph7.learnpostgres.feature.infopage.dto.UpdateInfoPageInput;
import com.tungph7.learnpostgres.feature.infopage.service.MarkdownLinks.Link;

/**
 * V29 (PCAR-189; AC10 của PCAR-154, USR-INFO05.5) thêm mục về tài xế vào cuối trang Privacy policy,
 * chỉ khi trang chưa ai lưu trên admin (NFR13 của PCAR-152).
 *
 * <p>Mỗi test tạo một database riêng trong container dùng chung, chạy Flyway với cấu hình như
 * {@code application.yml}, rồi xóa database đó. DB mà các test Spring dùng không bị đụng tới.
 *
 * <p>Nằm ở package của service để đọc nội dung bằng đúng luật Markdown mà lần lưu trên admin dùng.
 */
class DriversSectionMigrationTest extends AbstractContainerBaseTest {

  private static final String BEFORE = "28";
  private static final String DRIVERS_SECTION = "29";

  private static final List<String> LOCALES = List.of("en", "vi", "ko", "zh", "ja", "fr");

  /** Mục mới của mỗi ngôn ngữ. en và vi nguyên văn từ USR-INFO05.5 của {@code design.md}. */
  private static final Map<String, String> SECTIONS =
      Map.of(
          "en",
          "## Our drivers\n\n"
              + "We show a driver's first name, photo, languages, years of driving, where they live"
              + " and their introduction on this website only when the driver has agreed. A driver"
              + " can ask us to remove them at any time.",
          "vi",
          "## Tài xế của chúng tôi\n\n"
              + "Web chỉ hiện tên gọi, ảnh, ngôn ngữ nói được, số năm lái, nơi sống và lời giới"
              + " thiệu của một tài xế khi người đó đã đồng ý. Tài xế có thể yêu cầu gỡ bất cứ lúc"
              + " nào.",
          "ko",
          "## 저희 기사\n\n"
              + "기사의 이름, 사진, 구사 언어, 운전 경력, 거주지, 소개 글은 기사 본인이 동의한 경우에만 이"
              + " 웹사이트에 공개합니다. 기사는 언제든지 본인 정보의 삭제를 요청할 수 있습니다.",
          "zh",
          "## 我们的司机\n\n" + "只有在司机本人同意后，我们才会在本网站上显示其名字、照片、会说的语言、驾龄、居住地和个人介绍。" + "司机可以随时要求我们移除这些信息。",
          "ja",
          "## ドライバーについて\n\n"
              + "ドライバーの名前、写真、話せる言語、運転歴、居住地、紹介文は、本人が同意した場合にのみ本サイトに"
              + "掲載します。ドライバーは、いつでも掲載の削除を依頼できます。",
          "fr",
          "## Nos chauffeurs\n\n"
              + "Nous n'affichons le prénom, la photo, les langues parlées, les années de conduite,"
              + " le lieu de résidence et la présentation d'un chauffeur sur ce site que si"
              + " celui-ci a donné son accord. Un chauffeur peut nous demander à tout moment de"
              + " retirer ces informations.");

  /** Mọi cột của 5 trang: {@code version}, "Last updated" và ngày sửa của dòng. */
  private static final String PAGES = "SELECT p::text FROM app.info_pages p ORDER BY p.code";

  /** Mọi cột của các bản dịch, trừ phần chữ của trang Privacy. */
  private static final String EVERYTHING_ELSE =
      """
      SELECT page_code || ' ' || locale || ' ' || title || ' ' || seo_description || ' '
             || CASE WHEN page_code = 'privacy-policy' THEN '' ELSE body END
      FROM app.info_page_translations
      ORDER BY page_code, locale
      """;

  private static Flyway flyway(String database, String target) {
    return Flyway.configure()
        .configuration(Map.of("flyway.postgresql.transactional.lock", "false"))
        .dataSource(url(database), POSTGRES.getUsername(), POSTGRES.getPassword())
        .schemas("app")
        .defaultSchema("app")
        .table("flyway_schema_history")
        .validateMigrationNaming(true)
        .locations("classpath:db/migration")
        .target(target)
        .load();
  }

  private static String url(String database) {
    return "jdbc:postgresql://%s:%d/%s?stringtype=unspecified"
        .formatted(POSTGRES.getHost(), POSTGRES.getMappedPort(5432), database);
  }

  private static void admin(String sql) throws SQLException {
    try (Connection c =
            DriverManager.getConnection(
                POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
        Statement s = c.createStatement()) {
      s.execute(sql);
    }
  }

  /** Một database đang ở V28, có extension và schema như {@code db/init/test-init.sql}. */
  private static void withDatabaseOfThePreviousRelease(Consumer<String> body) throws SQLException {
    String database = "migration_" + UUID.randomUUID().toString().replace("-", "");
    admin("CREATE DATABASE " + database);
    try {
      try (Connection c =
              DriverManager.getConnection(
                  url(database), POSTGRES.getUsername(), POSTGRES.getPassword());
          Statement s = c.createStatement()) {
        for (String extension : List.of("uuid-ossp", "pgcrypto", "citext", "pg_trgm")) {
          s.execute("CREATE EXTENSION IF NOT EXISTS \"" + extension + "\"");
        }
        s.execute("CREATE SCHEMA IF NOT EXISTS app");
      }
      assertThat(flyway(database, BEFORE).migrate().targetSchemaVersion).isEqualTo(BEFORE);
      body.accept(database);
    } finally {
      admin("DROP DATABASE IF EXISTS " + database + " WITH (FORCE)");
    }
  }

  private static JdbcClient jdbc(String database) {
    return JdbcClient.create(
        new DriverManagerDataSource(url(database), POSTGRES.getUsername(), POSTGRES.getPassword()));
  }

  private static List<String> strings(JdbcClient jdbc, String sql) {
    return jdbc.sql(sql).query(String.class).list();
  }

  /** Bản dịch của trang Privacy theo ngôn ngữ. */
  private static Map<String, InfoPageTranslation> privacyPolicy(JdbcClient jdbc) {
    Map<String, InfoPageTranslation> translations = new LinkedHashMap<>();
    jdbc.sql(
            """
            SELECT locale, title, seo_description, body
            FROM app.info_page_translations
            WHERE page_code = 'privacy-policy'
            """)
        .query(
            rs -> {
              translations.put(
                  rs.getString("locale"),
                  new InfoPageTranslation(
                      rs.getString("title"),
                      rs.getString("seo_description"),
                      rs.getString("body")));
            });
    return translations;
  }

  /** Như {@code InfoPageRepository.save}: tăng version, thay mọi bản dịch, bỏ ngôn ngữ trống. */
  private static void saveOnTheAdmin(JdbcClient jdbc, String page) {
    jdbc.sql(
            """
            UPDATE app.info_pages
            SET content_updated_at = now(), version = version + 1, updated_by = 'owner'
            WHERE code = ?
            """)
        .param(page)
        .update();
    jdbc.sql(
            """
            UPDATE app.info_page_translations
            SET body = '## Mine' || E'\\n\\n' || locale
            WHERE page_code = ? AND locale IN ('en', 'vi')
            """)
        .param(page)
        .update();
    jdbc.sql("DELETE FROM app.info_page_translations WHERE page_code = ? AND locale = 'ja'")
        .param(page)
        .update();
  }

  @Test
  @DisplayName(
      "AC10: trang chưa ai lưu có đúng một mục mới ở cuối mỗi ngôn ngữ; phần trước đó, version,"
          + " ngày sửa và các trang khác giữ nguyên")
  void addsTheSectionToAPageNobodySaved() throws SQLException {
    withDatabaseOfThePreviousRelease(
        database -> {
          JdbcClient jdbc = jdbc(database);
          Map<String, InfoPageTranslation> before = privacyPolicy(jdbc);
          List<String> pagesBefore = strings(jdbc, PAGES);
          List<String> restBefore = strings(jdbc, EVERYTHING_ELSE);

          MigrateResult result = flyway(database, DRIVERS_SECTION).migrate();

          assertThat(result.success).isTrue();
          assertThat(result.migrationsExecuted).isOne();
          Map<String, InfoPageTranslation> after = privacyPolicy(jdbc);
          assertThat(after).containsOnlyKeys(LOCALES);
          for (String locale : LOCALES) {
            assertThat(after.get(locale).body())
                .as(locale)
                .isEqualTo(before.get(locale).body() + "\n\n" + SECTIONS.get(locale));
          }
          assertThat(strings(jdbc, PAGES)).isEqualTo(pagesBefore).hasSize(5);
          assertThat(strings(jdbc, EVERYTHING_ELSE)).isEqualTo(restBefore).hasSize(30);
          assertThat(
                  strings(
                      jdbc,
                      "SELECT migration_name FROM app._app_migration_log"
                          + " WHERE migration_name LIKE 'V29\\_\\_%'"))
              .containsExactly("V29__add_drivers_section_to_privacy_policy");
        });
  }

  @Test
  @DisplayName(
      "AC10: trang đã lưu trên admin không đổi ở ngôn ngữ nào, kể cả ngôn ngữ chủ nhà xe để trống")
  void leavesASavedPageAlone() throws SQLException {
    withDatabaseOfThePreviousRelease(
        database -> {
          JdbcClient jdbc = jdbc(database);
          saveOnTheAdmin(jdbc, "privacy-policy");
          Map<String, InfoPageTranslation> saved = privacyPolicy(jdbc);
          List<String> pagesBefore = strings(jdbc, PAGES);

          assertThat(flyway(database, DRIVERS_SECTION).migrate().success).isTrue();

          assertThat(privacyPolicy(jdbc)).isEqualTo(saved).hasSize(5).doesNotContainKey("ja");
          assertThat(strings(jdbc, PAGES)).isEqualTo(pagesBefore);
        });
  }

  @Test
  @DisplayName("AC10: chỉ lần lưu của trang Privacy giữ nó lại, không phải của trang khác")
  void addsTheSectionWhenOnlyAnotherPageWasSaved() throws SQLException {
    withDatabaseOfThePreviousRelease(
        database -> {
          JdbcClient jdbc = jdbc(database);
          saveOnTheAdmin(jdbc, "terms");
          List<String> restBefore = strings(jdbc, EVERYTHING_ELSE);

          assertThat(flyway(database, DRIVERS_SECTION).migrate().success).isTrue();

          Map<String, InfoPageTranslation> after = privacyPolicy(jdbc);
          for (String locale : LOCALES) {
            assertThat(after.get(locale).body()).as(locale).endsWith(SECTIONS.get(locale));
          }
          assertThat(strings(jdbc, EVERYTHING_ELSE)).isEqualTo(restBefore).hasSize(29);
        });
  }

  @Test
  @DisplayName(
      "Trang có mục mới qua được luật của một lần lưu trên admin (NFR8), và link duy nhất vẫn là"
          + " trang Liên hệ")
  void theNewContentFollowsTheMarkdownRules() throws SQLException {
    withDatabaseOfThePreviousRelease(
        database -> {
          JdbcClient jdbc = jdbc(database);

          assertThat(flyway(database, DRIVERS_SECTION).migrate().success).isTrue();

          Map<String, InfoPageTranslation> after = privacyPolicy(jdbc);
          assertThat(
                  InfoPageInputRules.check(
                      "privacy-policy", new UpdateInfoPageInput(null, after, 0L), LOCALES))
              .as("saving the page as it is changes nothing")
              .isEqualTo(after);
          for (String locale : LOCALES) {
            assertThat(MarkdownLinks.find(after.get(locale).body()))
                .as(locale)
                .containsExactly(new Link("/contact", true));
          }
        });
  }
}
