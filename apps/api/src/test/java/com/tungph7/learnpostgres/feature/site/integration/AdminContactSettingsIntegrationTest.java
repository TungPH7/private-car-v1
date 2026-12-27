package com.tungph7.learnpostgres.feature.site.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.function.Consumer;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;

import javax.sql.DataSource;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;
import com.tungph7.learnpostgres.LockTestSupport;
import com.tungph7.learnpostgres.feature.auth.AuthFixtures;
import com.tungph7.learnpostgres.feature.auth.domain.UserAccount;
import com.tungph7.learnpostgres.feature.auth.repository.RefreshTokenRepository;
import com.tungph7.learnpostgres.feature.auth.repository.UserAccountRepository;
import com.tungph7.learnpostgres.feature.auth.service.TokenService;
import com.tungph7.learnpostgres.feature.site.repository.ContactSettingsRepository;
import com.tungph7.learnpostgres.infrastructure.web.RevalidationTag;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

/**
 * {@code GET} và {@code PUT /api/v1/admin/contact-settings} end-to-end trên Postgres thật (API
 * Contract "Kênh liên hệ của admin" của docs/specs/PCAR-152/plan.md; AC22, AC23, AC24, AC25, AC30,
 * AC32, NFR7, NFR10, NFR12, NFR14): quyền {@code site-settings:manage} của SecurityConfig, token
 * thật. Webhook của web là mock: test kiểm api nhờ web làm mới tag {@code brand} đúng lúc.
 *
 * <p>Mỗi test lưu thật, nên trước nó các dòng của cài đặt được cất dưới dạng JSON và sau nó được
 * trả lại nguyên.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ExtendWith(OutputCaptureExtension.class)
class AdminContactSettingsIntegrationTest extends AbstractContainerBaseTest {

  private static final String PATH = "/api/v1/admin/contact-settings";
  private static final String WEB_PATH = "/api/v1/site-settings";

  /** Maven chạy test ở {@code apps/api}. */
  private static final Path EXAMPLES =
      Path.of("..", "..", "e2e", "contract", "contact-examples.json");

  private static final List<String> LOCALES = List.of("en", "vi", "ko", "zh", "ja", "fr");
  private static final List<String> CHANNELS =
      List.of("whatsapp", "zalo", "messenger", "kakaotalk", "line", "wechat", "phone");
  private static final String NUMBER = "15555550100";
  private static final String OTHER_NUMBER = "15555550101";
  private static final String ACCOUNT = "lanterndrivers.test";
  private static final String MAP = "https://www.google.com/maps/embed?pb=!1m14!1m12";

  /** Bảng của form, con trước cha: thứ tự xóa khi trả dữ liệu về. */
  private static final List<String> TABLES =
      List.of(
          "app.contact_opening_messages",
          "app.contact_channels",
          "app.contact_settings",
          "app.site_settings");

  /** Ảnh mã QR đang gắn, ảnh vừa tải lên, và ảnh đang gắn ở chỗ khác. */
  private static final UUID CURRENT = UUID.fromString("01970000-0000-7000-8000-0000000c0001");

  private static final UUID UPLOADED = UUID.fromString("01970000-0000-7000-8000-0000000c0002");
  private static final UUID ATTACHED_ELSEWHERE =
      UUID.fromString("01970000-0000-7000-8000-0000000c0003");
  private static final UUID UNKNOWN = UUID.fromString("01970000-0000-7000-8000-0000000c0004");
  private static final List<UUID> IMAGES = List.of(CURRENT, UPLOADED, ATTACHED_ELSEWHERE);

  @Autowired MockMvc mockMvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcClient jdbc;
  @Autowired PlatformTransactionManager transactionManager;
  @Autowired UserAccountRepository users;
  @Autowired RefreshTokenRepository refreshTokens;
  @Autowired PasswordEncoder passwordEncoder;
  @Autowired TokenService tokenService;
  @Autowired DataSource dataSource;
  @Autowired JdbcTemplate jdbcTemplate;

  @MockitoBean WebRevalidationClient webRevalidation;
  @MockitoSpyBean ContactSettingsRepository repository;

  private final Map<String, String> savedRows = new LinkedHashMap<>();
  private UserAccount admin;

  /** Authorization của một quản trị: ADMIN có quyền site-settings:manage của V25. */
  private String adminBearer;

  /** Authorization của một tài khoản CUSTOMER: token hợp lệ, không có quyền đó. */
  private String customerBearer;

  @BeforeEach
  void signInAndKeepTheSettings() {
    admin =
        AuthFixtures.saveUser(
            users, passwordEncoder, "contact.admin@example.com", "long password", "ADMIN");
    adminBearer = "Bearer " + tokenService.issue(admin).accessToken();
    UserAccount customer =
        AuthFixtures.saveUser(
            users, passwordEncoder, "contact.customer@example.com", "long password", "CUSTOMER");
    customerBearer = "Bearer " + tokenService.issue(customer).accessToken();

    TABLES.forEach(table -> savedRows.put(table, rowsAsJson(table)));
    inTransaction(
        () -> {
          insertImage(CURRENT, true);
          insertImage(UPLOADED, false);
          insertImage(ATTACHED_ELSEWHERE, true);
        });
  }

  @AfterEach
  void giveTheSettingsBackAndSignOut() {
    inTransaction(
        () -> {
          TABLES.forEach(table -> jdbc.sql("DELETE FROM " + table).update());
          savedRows.forEach(this::insertRows);
          jdbc.sql("DELETE FROM app.images WHERE id IN (:ids)").param("ids", IMAGES).update();
          jdbc.sql("DELETE FROM app.holiday_theme_changes WHERE changed_by = ?")
              .param(admin.getId())
              .update();
        });
    refreshTokens.deleteAll();
    users.deleteAll();
  }

  // ============================================================
  // GET
  // ============================================================

  @Test
  @DisplayName("Before the first save: seven channels off, the six drafted messages, nothing else")
  void get_beforeAnySave_givesTheFormOfTheContract() throws Exception {
    JsonNode form = read(getAsAdmin());

    assertThat(form.propertyNames())
        .containsExactlyInAnyOrder(
            "channels",
            "wechatQr",
            "openingMessages",
            "address",
            "mapEmbedUrl",
            "replyHours",
            "version",
            "savedAt");
    assertThat(form.get("channels").propertyNames()).containsExactlyElementsOf(CHANNELS);
    for (JsonNode channel : form.get("channels")) {
      assertThat(channel.propertyNames()).containsExactlyInAnyOrder("value", "isEnabled");
      assertThat(channel.get("value").isNull()).isTrue();
      assertThat(channel.get("isEnabled").asBoolean()).isFalse();
    }
    assertThat(form.get("openingMessages").propertyNames()).containsExactlyElementsOf(LOCALES);
    assertThat(form.get("openingMessages").get("fr").asString()).contains("{brand}");
    for (String part : List.of("wechatQr", "address", "mapEmbedUrl", "replyHours", "savedAt")) {
      assertThat(form.get(part).isNull()).as(part).isTrue();
    }
    assertThat(form.get("version").asLong()).isZero();
  }

  @Test
  @DisplayName("AC22 the admin reads the value of a channel that is off, and its QR code")
  void get_givesTheChannelsThatAreOff() throws Exception {
    save(
        0,
        form -> {
          channel(form, "zalo", NUMBER, false);
          channel(form, "wechat", ACCOUNT, false);
          form.put("wechatQrImageId", UPLOADED);
        });

    JsonNode form = read(getAsAdmin());

    assertThat(form.get("channels").get("zalo").get("value").asString()).isEqualTo(NUMBER);
    assertThat(form.get("channels").get("zalo").get("isEnabled").asBoolean()).isFalse();
    JsonNode image = form.get("wechatQr");
    assertThat(image.propertyNames()).containsExactlyInAnyOrder("id", "key", "width", "height");
    assertThat(image.get("id").asString()).isEqualTo(UPLOADED.toString());
    assertThat(image.get("key").asString()).isEqualTo(keyOf(UPLOADED));
    assertThat(image.get("width").asInt()).isEqualTo(828);
    assertThat(image.get("height").asInt()).isEqualTo(1124);
    JsonNode web = read(get(WEB_PATH));
    assertThat(web.get("contactChannels").isEmpty()).isTrue();
    assertThat(web.get("wechatQr").isNull()).isTrue();
  }

  // ============================================================
  // PUT: 200
  // ============================================================

  @Test
  @DisplayName("AC22 a save of the whole form is what the admin and the web read next")
  void save_changesTheSettingsOfTheWeb() throws Exception {
    Instant before = databaseNow();

    JsonNode saved =
        save(
            0,
            form -> {
              turnEveryChannelOn(form);
              form.put("wechatQrImageId", UPLOADED);
              form.put("address", "Hoàng thành Huế, Huế");
              form.put("mapEmbedUrl", MAP);
              form.put("replyHours", Map.of("from", "06:00", "to", "22:30"));
            });

    assertThat(saved).isEqualTo(read(getAsAdmin()));
    assertThat(saved.get("version").asLong()).isEqualTo(1);
    assertThat(Instant.parse(saved.get("savedAt").asString())).isBetween(before, databaseNow());
    JsonNode web = read(get(WEB_PATH));
    assertThat(web.get("contactChannels").propertyNames()).containsExactlyElementsOf(CHANNELS);
    assertThat(web.get("contactChannels").get("phone").asString()).isEqualTo(NUMBER);
    assertThat(web.get("contactChannels").get("wechat").asString()).isEqualTo(ACCOUNT);
    assertThat(web.get("wechatQr").get("key").asString()).isEqualTo(keyOf(UPLOADED));
    JsonNode contact = web.get("contactInfo");
    assertThat(contact.get("address").asString()).isEqualTo("Hoàng thành Huế, Huế");
    assertThat(contact.get("mapEmbedUrl").asString()).isEqualTo(MAP);
    assertThat(contact.get("replyHours").get("from").asString()).isEqualTo("06:00");
    assertThat(contact.get("replyHours").get("to").asString()).isEqualTo("22:30");
  }

  @Test
  @DisplayName("AC22 a channel turned off leaves the web and keeps its number for the next time")
  void save_aChannelOffAndOnAgain_keepsItsValue() throws Exception {
    save(0, AdminContactSettingsIntegrationTest::turnEveryChannelOn);

    save(1, form -> channel(form, "zalo", valueIn(form, "zalo"), false));
    assertThat(read(get(WEB_PATH)).get("contactChannels").has("zalo")).isFalse();

    save(2, form -> channel(form, "zalo", valueIn(form, "zalo"), true));
    assertThat(read(get(WEB_PATH)).get("contactChannels").get("zalo").asString()).isEqualTo(NUMBER);
  }

  @Test
  @DisplayName("NFR12 after every kind of save the six old columns hold the channels that are on")
  void save_copiesTheChannelsThatAreOnToTheOldColumns() throws Exception {
    save(0, AdminContactSettingsIntegrationTest::turnEveryChannelOn);
    expectTheOldColumnsToHoldTheEnabledChannels(6);

    save(
        1,
        form -> {
          channel(form, "whatsapp", OTHER_NUMBER, true);
          channel(form, "zalo", NUMBER, false);
          channel(form, "line", null, false);
        });
    expectTheOldColumnsToHoldTheEnabledChannels(4);

    save(2, form -> form.put("address", "Huế"));
    expectTheOldColumnsToHoldTheEnabledChannels(4);

    save(3, form -> channel(form, "zalo", NUMBER, true));
    expectTheOldColumnsToHoldTheEnabledChannels(5);

    save(
        4,
        form -> CHANNELS.forEach(channel -> channel(form, channel, valueIn(form, channel), false)));
    expectTheOldColumnsToHoldTheEnabledChannels(0);
  }

  @Test
  @DisplayName("AC25 a new French message is the one the web reads, and the others stay")
  void save_withANewMessage_changesThatLanguage() throws Exception {
    JsonNode before = read(get(WEB_PATH)).get("openingMessages");

    save(0, form -> message(form, "fr", " Bonjour {brand}, une voiture ? "));

    JsonNode after = read(get(WEB_PATH)).get("openingMessages");
    assertThat(after.get("fr").asString()).isEqualTo("Bonjour {brand}, une voiture ?");
    for (String locale : LOCALES.subList(0, 5)) {
      assertThat(after.get(locale)).as(locale).isEqualTo(before.get(locale));
    }
  }

  @Test
  @DisplayName("Null takes the address, the map, the hours and a value off")
  void save_withNulls_takesTheValuesOff() throws Exception {
    save(
        0,
        form -> {
          channel(form, "line", ACCOUNT, true);
          form.put("address", "Huế");
          form.put("mapEmbedUrl", MAP);
          form.put("replyHours", Map.of("from", "06:00", "to", "22:00"));
        });

    JsonNode saved =
        save(
            1,
            form -> {
              channel(form, "line", null, false);
              form.put("address", null);
              form.put("mapEmbedUrl", null);
              form.put("replyHours", null);
            });

    assertThat(saved.get("channels").get("line").get("value").isNull()).isTrue();
    for (String part : List.of("address", "mapEmbedUrl", "replyHours")) {
      assertThat(saved.get(part).isNull()).as(part).isTrue();
    }
  }

  @Test
  @DisplayName("NFR7 a new holiday theme or brand gives this form no 409, nor this form them")
  void save_afterAThemeAndABrandSave_isAccepted() throws Exception {
    Map<String, Object> form = currentForm();
    mockMvc
        .perform(
            put("/api/v1/site-settings/holiday-theme")
                .header("Authorization", adminBearer)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"code\":\"christmas\"}"))
        .andExpect(status().isOk());
    inTransaction(
        () ->
            jdbc.sql(
                    """
                    UPDATE app.site_settings
                    SET brand_name = 'Other Drivers', contact_email = 'hello@lanterndrivers.test',
                        brand_version = brand_version + 1, brand_saved_at = now()
                    """)
                .update());
    String others = themeAndBrand();

    channel(form, "phone", NUMBER, true);
    read(putAs(adminBearer, form));

    assertThat(themeAndBrand()).isEqualTo(others);
    assertThat(read(getAsAdmin()).get("version").asLong()).isEqualTo(1);
  }

  @Test
  @DisplayName("A save records who saved, and moves the version even with no change")
  void save_withoutAnyChange_movesTheVersion() throws Exception {
    JsonNode one = save(0, form -> {});
    JsonNode two = save(1, form -> {});

    assertThat(two.get("version").asLong()).isEqualTo(2);
    assertThat(Instant.parse(two.get("savedAt").asString()))
        .isAfter(Instant.parse(one.get("savedAt").asString()));
    assertThat(
            jdbc.sql(
                    """
                    SELECT updated_by FROM app.contact_settings
                    UNION SELECT updated_by FROM app.contact_channels
                    UNION SELECT updated_by FROM app.site_settings
                    """)
                .query(String.class)
                .list())
        .containsExactly(admin.getId().toString());
  }

  @Test
  @DisplayName("A save asks the web to revalidate the brand tag, once")
  void save_asksTheWebToRevalidate() throws Exception {
    save(0, form -> {});

    verify(webRevalidation, times(1)).revalidate(RevalidationTag.BRAND);
  }

  @Test
  @DisplayName("NFR10 the log has the account and the version, and nothing of the form")
  void save_logsNothingOfTheForm(CapturedOutput output) throws Exception {
    Consumer<Map<String, Object>> unlogged =
        form -> {
          channel(form, "whatsapp", "15555550177", true);
          channel(form, "line", "unlogged-account", true);
          message(form, "vi", "unlogged message");
          form.put("address", "unlogged address");
          form.put("mapEmbedUrl", MAP + "!unlogged");
          form.put("wechatQrImageId", UPLOADED);
        };

    save(0, unlogged);
    Map<String, Object> wrong = currentForm();
    unlogged.accept(wrong);
    channel(wrong, "zalo", "+15555550177", true);
    mockMvc.perform(putAs(adminBearer, wrong)).andExpect(status().isBadRequest());

    assertThat(output.getOut().lines().filter(line -> line.contains("Contact settings")))
        .singleElement()
        .asString()
        .contains("version 1", admin.getId().toString());
    assertThat(output.getAll())
        .doesNotContain("15555550177", "unlogged", MAP)
        .doesNotContain(keyOf(UPLOADED));
  }

  // ============================================================
  // PUT: ảnh mã QR (AC24)
  // ============================================================

  @Test
  @DisplayName("AC24 a save with a new QR code attaches it and retires the old one")
  void save_withANewImage_attachesItAndRetiresTheOldOne() throws Exception {
    inTransaction(() -> attachAsTheQrCode(CURRENT));

    JsonNode saved = save(0, form -> form.put("wechatQrImageId", UPLOADED));

    assertThat(saved.get("wechatQr").get("id").asString()).isEqualTo(UPLOADED.toString());
    assertThat(isSet(UPLOADED, "attached_at")).isTrue();
    assertThat(isSet(CURRENT, "retired_at")).isTrue();
  }

  @Test
  @DisplayName("AC24 a save with the current QR code keeps it, and one with null removes it")
  void save_keepsOrRemovesTheImage() throws Exception {
    inTransaction(
        () -> {
          attachAsTheQrCode(CURRENT);
          jdbc.sql(
                  """
                  UPDATE app.contact_channels SET value = 'lanterndrivers.test', is_enabled = true
                  WHERE channel = 'wechat'
                  """)
              .update();
        });

    assertThat(save(0, form -> {}).get("wechatQr").get("id").asString())
        .isEqualTo(CURRENT.toString());
    assertThat(isSet(CURRENT, "retired_at")).isFalse();

    assertThat(save(1, form -> form.put("wechatQrImageId", null)).get("wechatQr").isNull())
        .isTrue();
    assertThat(isSet(CURRENT, "retired_at")).isTrue();
    JsonNode web = read(get(WEB_PATH));
    assertThat(web.get("contactChannels").get("wechat").asString()).isEqualTo(ACCOUNT);
    assertThat(web.get("wechatQr").isNull()).isTrue();
  }

  static Stream<UUID> imagesThatCannotBeAttached() {
    return Stream.of(ATTACHED_ELSEWHERE, UNKNOWN);
  }

  @ParameterizedTest(name = "AC24 the image {0} cannot be attached: 400 at wechatQrImageId")
  @MethodSource("imagesThatCannotBeAttached")
  void save_withAnImageItCannotAttach_failsAtTheImage(UUID image) throws Exception {
    inTransaction(() -> attachAsTheQrCode(CURRENT));

    expectRefused(
        form -> {
          channel(form, "phone", NUMBER, true);
          form.put("wechatQrImageId", image);
        },
        "wechatQrImageId");
  }

  // ============================================================
  // PUT: 400 (AC23, AC32)
  // ============================================================

  static Stream<Arguments> wrongForms() {
    return Stream.of(
        wrong(
            "a channel on without a value",
            form -> channel(form, "whatsapp", null, true),
            "channels.whatsapp.value"),
        wrong(
            "a number with a plus sign",
            form -> channel(form, "phone", "+" + NUMBER, true),
            "channels.phone.value"),
        wrong(
            "a wrong ID of a channel that is off",
            form -> channel(form, "line", "@lantern", false),
            "channels.line.value"),
        wrong("a blank message", form -> message(form, "ko", " "), "openingMessages.ko"),
        wrong(
            "a message of 301 characters",
            form -> message(form, "en", "a".repeat(301)),
            "openingMessages.en"),
        wrong(
            "hours that end before they start",
            form -> form.put("replyHours", Map.of("from", "22:00", "to", "06:00")),
            "replyHours.to"),
        wrong(
            "errors in every part",
            form -> {
              channel(form, "wechat", null, true);
              message(form, "vi", "");
              form.put("address", "a".repeat(201));
              form.put("mapEmbedUrl", "<iframe src=\"" + MAP + "\"></iframe>");
              form.put("replyHours", Map.of("from", "06:15", "to", "22:00"));
            },
            "channels.wechat.value",
            "openingMessages.vi",
            "address",
            "mapEmbedUrl",
            "replyHours.from"));
  }

  @ParameterizedTest(name = "AC23 {0} fails at {2} and saves nothing, the image too")
  @MethodSource("wrongForms")
  void save_withAWrongField_failsAtThatFieldAndSavesNothing(
      String name, Consumer<Map<String, Object>> change, List<String> fields) throws Exception {
    inTransaction(() -> attachAsTheQrCode(CURRENT));

    expectRefused(
        form -> {
          turnEveryChannelOn(form);
          form.put("wechatQrImageId", UPLOADED);
          change.accept(form);
        },
        fields.toArray(String[]::new));
  }

  static Stream<String> refusedMaps() throws Exception {
    JsonNode examples = JsonMapper.shared().readTree(Files.readString(EXAMPLES));
    return Stream.concat(
        elements(examples.get("mapEmbedUrls"))
            .filter(example -> !example.get("accepted").asBoolean())
            .map(example -> example.get("value").asString()),
        Stream.of(
            "http://www.google.com/maps/embed",
            "https://www.google.com.example.test/maps/embed",
            "https://www.google.com/search"));
  }

  @ParameterizedTest(name = "AC32 [{0}] gives 400 and keeps the map that is saved")
  @MethodSource("refusedMaps")
  void save_withAnotherValueAsTheMap_keepsTheSavedMap(String value) throws Exception {
    inTransaction(
        () -> jdbc.sql("UPDATE app.contact_settings SET map_embed_url = ?").param(MAP).update());

    expectRefused(form -> form.put("mapEmbedUrl", value), "mapEmbedUrl");
  }

  @Test
  void save_withAnEmptyBody_failsAtTheRequiredParts() throws Exception {
    expectValidationFailedAndNothingSaved(
        putAs(adminBearer, Map.of()), "channels", "openingMessages", "version");
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "",
        "{\"wechatQrImageId\":\"not-an-id\"}",
        "{\"channels\":[]}",
        "{\"channels\":{\"line\":\"text\"}}"
      })
  void save_withABodyThatIsNotTheContract_givesABadRequestAndSavesNothing(String body)
      throws Exception {
    expectProblemAndNothingChanged(putBody(adminBearer, body), 400, "MALFORMED_REQUEST");
  }

  // ============================================================
  // PUT: 409, và lỗi giữa chừng
  // ============================================================

  @ParameterizedTest(name = "NFR7 version {0} is not the saved one: 409 and nothing changes")
  @ValueSource(longs = {0, 2})
  void save_withAnotherVersion_givesOptimisticLockConflictAndChangesNothing(long version)
      throws Exception {
    save(0, form -> {});
    reset(webRevalidation);
    Map<String, Object> late = currentForm();
    turnEveryChannelOn(late);
    late.put("wechatQrImageId", UPLOADED);
    late.put("version", version);

    expectProblemAndNothingChanged(putAs(adminBearer, late), 409, "OPTIMISTIC_LOCK_CONFLICT");
  }

  @Test
  @DisplayName("NFR7 a save racing another one gives 409 and keeps the form of the other")
  void save_whileAnotherSaveCommits_givesOptimisticLockConflict() throws Exception {
    Map<String, Object> form = currentForm();
    form.put("address", "Late");
    MockHttpServletRequestBuilder late = putAs(adminBearer, form);
    try (Connection other =
        LockTestSupport.holdRowLock(
            dataSource,
            "UPDATE app.contact_settings SET version = version + 1, address = ? RETURNING id",
            "First")) {
      CompletableFuture<Integer> waiting = CompletableFuture.supplyAsync(() -> statusOf(late));
      LockTestSupport.awaitLockWaiters(jdbcTemplate, 1);
      other.commit();
      assertThat(waiting.get(LockTestSupport.WAIT_SECONDS, TimeUnit.SECONDS)).isEqualTo(409);
    }

    assertThat(read(getAsAdmin()).get("address").asString()).isEqualTo("First");
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  @Test
  @DisplayName("NFR14 a save failing at its last step changes nothing, the images too")
  void save_failingAtItsLastStep_changesNothing() throws Exception {
    inTransaction(() -> attachAsTheQrCode(CURRENT));
    Map<String, Object> form = currentForm();
    turnEveryChannelOn(form);
    message(form, "en", "New");
    form.put("wechatQrImageId", UPLOADED);
    doThrow(new IllegalStateException("Simulated failure")).when(repository).find();

    expectProblemAndNothingChanged(putAs(adminBearer, form), 500, "INTERNAL_ERROR");
  }

  // ============================================================
  // 401, 403 (AC30), OpenAPI
  // ============================================================

  @ParameterizedTest(name = "AC30 {0} without a token gives 401 and changes nothing")
  @ValueSource(strings = {"GET", "PUT"})
  void withoutAToken_givesUnauthenticatedAndChangesNothing(String method) throws Exception {
    expectProblemAndNothingChanged(rightRequest(method, null), 401, "UNAUTHENTICATED");
  }

  @ParameterizedTest(name = "AC30 {0} without site-settings:manage gives 403, changes nothing")
  @ValueSource(strings = {"GET", "PUT"})
  void withoutThePermission_givesAccessDeniedAndChangesNothing(String method) throws Exception {
    expectProblemAndNothingChanged(rightRequest(method, customerBearer), 403, "ACCESS_DENIED");
  }

  @Test
  void apiDocs_declareTheStatusesOfBothOperations() throws Exception {
    JsonNode path = read(get("/v3/api-docs")).get("paths").get(PATH);

    assertThat(path.get("get").get("responses").propertyNames()).contains("200", "401", "403");
    assertThat(path.get("put").get("responses").propertyNames())
        .contains("200", "400", "401", "403", "409");
  }

  // ============================================================
  // Helpers: bodies and requests
  // ============================================================

  private static Arguments wrong(
      String name, Consumer<Map<String, Object>> change, String... fields) {
    return Arguments.of(name, change, List.of(fields));
  }

  /** Form đang lưu, đổi thành body của {@code PUT} như admin gửi. */
  private Map<String, Object> currentForm() throws Exception {
    JsonNode saved = read(getAsAdmin());
    Map<String, Object> form = new LinkedHashMap<>();
    Map<String, Object> channels = new LinkedHashMap<>();
    saved.get("channels").properties().forEach(one -> channels.put(one.getKey(), one.getValue()));
    form.put("channels", channels);
    JsonNode image = saved.get("wechatQr");
    form.put("wechatQrImageId", image.isNull() ? null : image.get("id"));
    Map<String, Object> messages = new LinkedHashMap<>();
    saved
        .get("openingMessages")
        .properties()
        .forEach(one -> messages.put(one.getKey(), one.getValue()));
    form.put("openingMessages", messages);
    for (String part : List.of("address", "mapEmbedUrl", "replyHours", "version")) {
      form.put(part, saved.get(part));
    }
    return form;
  }

  private static void channel(
      Map<String, Object> form, String channel, String value, boolean isEnabled) {
    Map<String, Object> setting = new LinkedHashMap<>();
    setting.put("value", value);
    setting.put("isEnabled", isEnabled);
    putIn(form, "channels", channel, setting);
  }

  /** Đổi một mục của {@code channels} hay {@code openingMessages}. */
  private static void putIn(Map<String, Object> form, String part, String name, Object value) {
    Map<String, Object> changed = new LinkedHashMap<>();
    ((Map<?, ?>) form.get(part)).forEach((key, one) -> changed.put((String) key, one));
    changed.put(name, value);
    form.put(part, changed);
  }

  /** Giá trị mà form vừa đọc có ở {@code channel}. */
  private static String valueIn(Map<String, Object> form, String channel) {
    JsonNode value = ((JsonNode) ((Map<?, ?>) form.get("channels")).get(channel)).get("value");
    return value.isNull() ? null : value.asString();
  }

  private static void message(Map<String, Object> form, String locale, String message) {
    putIn(form, "openingMessages", locale, message);
  }

  private static void turnEveryChannelOn(Map<String, Object> form) {
    CHANNELS.forEach(
        channel ->
            channel(
                form,
                channel,
                List.of("whatsapp", "zalo", "phone").contains(channel) ? NUMBER : ACCOUNT,
                true));
  }

  /** Đọc form, đổi nó như {@code change}, lưu với {@code version}, và đòi 200. */
  private JsonNode save(long version, Consumer<Map<String, Object>> change) throws Exception {
    Map<String, Object> form = currentForm();
    change.accept(form);
    form.put("version", version);
    return read(putAs(adminBearer, form));
  }

  private MockHttpServletRequestBuilder getAsAdmin() {
    return get(PATH).header("Authorization", adminBearer);
  }

  private MockHttpServletRequestBuilder putAs(String authorization, Map<String, Object> form) {
    return putBody(authorization, json.writeValueAsString(form));
  }

  private static MockHttpServletRequestBuilder putBody(String authorization, String body) {
    MockHttpServletRequestBuilder request =
        put(PATH).contentType(MediaType.APPLICATION_JSON).content(body);
    return authorization == null ? request : request.header("Authorization", authorization);
  }

  /** Một request mà, với quyền site-settings:manage, sẽ đọc hay đổi form. */
  private MockHttpServletRequestBuilder rightRequest(String method, String authorization)
      throws Exception {
    if ("PUT".equals(method)) {
      Map<String, Object> form = currentForm();
      turnEveryChannelOn(form);
      return putAs(authorization, form);
    }
    return authorization == null ? get(PATH) : get(PATH).header("Authorization", authorization);
  }

  private JsonNode read(MockHttpServletRequestBuilder request) throws Exception {
    return json.readTree(
        mockMvc
            .perform(request)
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString(StandardCharsets.UTF_8));
  }

  private int statusOf(MockHttpServletRequestBuilder request) {
    try {
      return mockMvc.perform(request).andReturn().getResponse().getStatus();
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
  }

  private static Stream<JsonNode> elements(JsonNode array) {
    return StreamSupport.stream(array.spliterator(), false);
  }

  /** Form đang lưu với {@code change} bị từ chối ở đúng các ô {@code fields}. */
  private void expectRefused(Consumer<Map<String, Object>> change, String... fields)
      throws Exception {
    Map<String, Object> form = currentForm();
    change.accept(form);
    expectValidationFailedAndNothingSaved(putAs(adminBearer, form), fields);
  }

  /** 400 {@code VALIDATION_FAILED} với đúng các ô của {@code fields}, và không gì đổi. */
  private void expectValidationFailedAndNothingSaved(
      MockHttpServletRequestBuilder request, String... fields) throws Exception {
    List<String> before = snapshot();

    String problem =
        mockMvc
            .perform(request)
            .andExpect(status().isBadRequest())
            .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
            .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
            .andReturn()
            .getResponse()
            .getContentAsString(StandardCharsets.UTF_8);

    assertThat(
            elements(json.readTree(problem).get("errors"))
                .map(error -> error.get("field").asString()))
        .containsExactly(fields);
    assertThat(snapshot()).isEqualTo(before);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  private void expectProblemAndNothingChanged(
      MockHttpServletRequestBuilder request, int status, String code) throws Exception {
    List<String> before = snapshot();

    mockMvc
        .perform(request)
        .andExpect(status().is(status))
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value(code));

    assertThat(snapshot()).isEqualTo(before);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  // ============================================================
  // Helpers: data
  // ============================================================

  /**
   * Sáu cột kênh cũ, mà bản api trước còn đọc, giữ đúng các kênh đang bật của bảng kênh, trừ
   * WeChat: bản trước không có kênh đó.
   */
  private void expectTheOldColumnsToHoldTheEnabledChannels(int count) {
    Map<String, String> enabled = new TreeMap<>();
    jdbc.sql("SELECT channel, value FROM app.contact_channels WHERE is_enabled")
        .query(
            rs -> {
              enabled.put(rs.getString(1), rs.getString(2));
            });
    enabled.remove("wechat");
    Map<String, Object> columns =
        jdbc.sql(
                """
                SELECT whatsapp_number AS whatsapp, zalo_number AS zalo, phone_number AS phone,
                       messenger_id AS messenger, kakaotalk_id AS kakaotalk, line_id AS line
                FROM app.site_settings
                """)
            .query()
            .singleRow();
    columns.values().removeIf(value -> value == null);

    assertThat(columns).hasSize(count);
    assertThat(new TreeMap<>(columns)).isEqualTo(enabled);
  }

  /** Phần của theme dịp lễ và thương hiệu, kể cả hai version, mà form kênh không được đụng. */
  private String themeAndBrand() {
    return jdbc.sql(
            """
            SELECT ROW(brand_name, contact_email, brand_version, brand_saved_at,
                       holiday_theme_code, holiday_theme_changed_at, version)::text
            FROM app.site_settings
            """)
        .query(String.class)
        .single();
  }

  /** Mọi thứ một lần lưu có thể đổi, mỗi dòng một chuỗi, theo thứ tự cố định. */
  private List<String> snapshot() {
    return jdbc.sql(
            """
            SELECT 'channel' || c::text AS line FROM app.contact_channels c
            UNION ALL SELECT 'contact' || c::text FROM app.contact_settings c
            UNION ALL SELECT 'message' || m::text FROM app.contact_opening_messages m
            UNION ALL SELECT 'site' || s::text FROM app.site_settings s
            UNION ALL SELECT 'image' || i::text FROM app.images i
            ORDER BY line
            """)
        .query(String.class)
        .list();
  }

  private String rowsAsJson(String table) {
    return jdbc.sql("SELECT coalesce(json_agg(t), '[]')::text FROM " + table + " t")
        .query(String.class)
        .single();
  }

  private void insertRows(String table, String rows) {
    jdbc.sql(
            "INSERT INTO %1$s SELECT * FROM json_populate_recordset(NULL::%1$s, ?::json)"
                .formatted(table))
        .param(rows)
        .update();
  }

  private void insertImage(UUID id, boolean attached) {
    jdbc.sql(
            """
            INSERT INTO app.images
                (id, storage_key, content_type, width, height, byte_size, attached_at)
            VALUES (:id, :key, 'image/jpeg', 828, 1124, 1000, CASE WHEN :attached THEN now() END)
            """)
        .param("id", id)
        .param("key", keyOf(id))
        .param("attached", attached)
        .update();
  }

  /** Key của ảnh thử trên nơi lưu: 32 chữ hex của id. */
  private static String keyOf(UUID image) {
    return image.toString().replace("-", "");
  }

  private void attachAsTheQrCode(UUID image) {
    jdbc.sql("UPDATE app.contact_settings SET wechat_qr_image_id = ?").param(image).update();
  }

  private boolean isSet(UUID image, String column) {
    return jdbc.sql("SELECT " + column + " IS NOT NULL FROM app.images WHERE id = ?")
        .param(image)
        .query(Boolean.class)
        .single();
  }

  private Instant databaseNow() {
    return jdbc.sql("SELECT clock_timestamp()")
        .query((rs, rowNum) -> rs.getObject(1, OffsetDateTime.class).toInstant())
        .single();
  }

  /** Hikari của app tắt auto-commit: câu ghi cần transaction của chính nó để request thấy. */
  private void inTransaction(Runnable writes) {
    new TransactionTemplate(transactionManager).executeWithoutResult(status -> writes.run());
  }
}
