package com.tungph7.learnpostgres.feature.route.service;

import static java.time.ZoneOffset.UTC;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.sql.SQLException;
import java.time.Clock;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.BusinessException;
import com.tungph7.learnpostgres.common.error.ConflictException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.media.service.ImageService;
import com.tungph7.learnpostgres.feature.route.dto.AdminRouteListResponse;
import com.tungph7.learnpostgres.feature.route.dto.AdminRouteListResponse.AdminRouteListItem;
import com.tungph7.learnpostgres.feature.route.dto.RouteInput;
import com.tungph7.learnpostgres.feature.route.dto.RouteTranslationInput;
import com.tungph7.learnpostgres.feature.route.repository.AdminRouteQueryRepository;
import com.tungph7.learnpostgres.feature.route.repository.RouteRepository;
import com.tungph7.learnpostgres.feature.route.repository.RouteSlugRedirectRepository;

@ExtendWith(MockitoExtension.class)
class AdminRouteServiceTest {

  private static final UUID ADMIN = UUID.fromString("01970000-0000-7000-8000-0000000000aa");
  private static final UUID FIRST = UUID.fromString("01970000-0000-7000-8000-000000000001");
  private static final UUID SECOND = UUID.fromString("01970000-0000-7000-8000-000000000002");
  private static final UUID THIRD = UUID.fromString("01970000-0000-7000-8000-000000000003");

  /** Dòng đầu của lỗi Postgres khi UNIQUE (locale, slug) chặn một lần lưu. */
  private static final String SLUG_VIOLATION =
      "ERROR: duplicate key value violates unique constraint"
          + " \"route_translations_locale_slug_unique\"";

  private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-12-17T03:00:00Z"), UTC);

  @Mock AdminRouteQueryRepository repository;
  @Mock RouteRepository routes;
  @Mock RouteSlugRedirectRepository redirects;
  @Mock ImageService images;
  @Mock ApplicationEventPublisher events;
  @InjectMocks AdminRouteService service;

  @Test
  void list_givesTheRoutesOfTheRepository() {
    var item =
        new AdminRouteListItem(
            FIRST,
            1,
            Map.of("en", "Hue"),
            Map.of("en", "Hoi An"),
            30,
            45,
            List.of(),
            false,
            List.of(),
            null);
    when(repository.routesByPosition()).thenReturn(List.of(item));

    AdminRouteListResponse response = service.list();

    assertThat(response.routes()).containsExactly(item);
  }

  @Test
  void reorder_aNewOrder_savesItAndAnnouncesTheChange() {
    when(repository.lockRouteIds()).thenReturn(List.of(FIRST, SECOND, THIRD));

    service.reorder(ADMIN, List.of(SECOND, FIRST, THIRD));

    verify(repository).reorder(List.of(SECOND, FIRST, THIRD), ADMIN.toString());
    verify(events).publishEvent(new RoutesChanged());
  }

  @Test
  void reorder_theSameOrder_savesNothingAndAnnouncesNothing() {
    when(repository.lockRouteIds()).thenReturn(List.of(FIRST, SECOND));

    service.reorder(ADMIN, List.of(FIRST, SECOND));

    verify(repository, never()).reorder(anyList(), anyString());
    verify(events, never()).publishEvent(any());
  }

  @Test
  void reorder_withoutARouteOfTheDatabase_givesRouteOrderStale() {
    when(repository.lockRouteIds()).thenReturn(List.of(FIRST, SECOND, THIRD));

    assertThatThrownBy(() -> service.reorder(ADMIN, List.of(SECOND, FIRST)))
        .isInstanceOf(ConflictException.class)
        .extracting(e -> ((BusinessException) e).getCode())
        .isEqualTo(ErrorCode.ROUTE_ORDER_STALE);
    verify(repository, never()).reorder(anyList(), anyString());
    verify(events, never()).publishEvent(any());
  }

  @Test
  void reorder_withARouteThatIsNotInTheDatabase_givesRouteOrderStale() {
    when(repository.lockRouteIds()).thenReturn(List.of(FIRST, SECOND));

    assertThatThrownBy(() -> service.reorder(ADMIN, List.of(SECOND, FIRST, THIRD)))
        .isInstanceOf(ConflictException.class)
        .extracting(e -> ((BusinessException) e).getCode())
        .isEqualTo(ErrorCode.ROUTE_ORDER_STALE);
    verify(repository, never()).reorder(anyList(), anyString());
  }

  @Test
  void reorder_withARouteTwice_givesValidationFailedOnRouteIds_beforeLocking() {
    assertThatThrownBy(() -> service.reorder(ADMIN, List.of(FIRST, SECOND, FIRST)))
        .isInstanceOf(BadRequestException.class)
        .satisfies(
            e -> {
              var problem = (BusinessException) e;
              assertThat(problem.getCode()).isEqualTo(ErrorCode.VALIDATION_FAILED);
              assertThat(problem.getProperties()).containsKey("errors");
              assertThat(problem.getProperties().get("errors").toString())
                  .contains("routeIds")
                  .contains(FIRST.toString());
            });
    verify(repository, never()).lockRouteIds();
    verify(events, never()).publishEvent(any());
  }

  @Test
  void reorder_noRoutesAndAnEmptyOrder_savesNothing() {
    when(repository.lockRouteIds()).thenReturn(List.of());

    service.reorder(ADMIN, List.of());

    verify(repository, never()).reorder(anyList(), anyString());
    verify(events, never()).publishEvent(any());
  }

  // ============================================================
  // create, update: lần lưu đua nhau bị UNIQUE (locale, slug) chặn
  // ============================================================

  @Test
  void takenSlug_readsTheLanguageAndTheSlugFromTheDetailOfPostgres() {
    var violation =
        violation(SLUG_VIOLATION + "\n  Detail: Key (locale, slug)=(vi, hue-den-hoi-an) exists.");

    Optional<ConflictException> taken =
        AdminRouteService.takenSlug(
            violation, slugs("en", "hue-to-hoi-an", "vi", "hue-den-hoi-an"));

    assertThat(taken).isPresent();
    assertThat(taken.get().getCode()).isEqualTo(ErrorCode.ROUTE_SLUG_TAKEN);
    assertThat(taken.get().getProperties())
        .containsEntry("locale", "vi")
        .containsEntry("slug", "hue-den-hoi-an");
  }

  @Test
  void takenSlug_withoutTheDetail_namesTheFirstNewSlug() {
    Optional<ConflictException> taken =
        AdminRouteService.takenSlug(
            violation(SLUG_VIOLATION), slugs("en", "hue-to-hoi-an", "vi", "hue-den-hoi-an"));

    assertThat(taken).isPresent();
    assertThat(taken.get().getProperties())
        .containsEntry("locale", "en")
        .containsEntry("slug", "hue-to-hoi-an");
  }

  @Test
  void takenSlug_ofAnotherConstraint_isEmpty() {
    var violation =
        violation(
            "ERROR: duplicate key value violates unique constraint \"routes_position_unique\"");

    assertThat(AdminRouteService.takenSlug(violation, slugs("en", "hue-to-hoi-an"))).isEmpty();
  }

  @Test
  void takenSlug_withoutAMessage_isEmpty() {
    assertThat(
            AdminRouteService.takenSlug(
                new DataIntegrityViolationException(null), slugs("en", "hue-to-hoi-an")))
        .isEmpty();
  }

  @Test
  void create_stoppedByTheUniqueSlug_givesRouteSlugTakenAndAnnouncesNothing() {
    AdminRouteService creating =
        new AdminRouteService(repository, routes, redirects, images, events, CLOCK);
    givenTheSiteAndThePlaces();
    when(routes.saveAndFlush(any())).thenThrow(violation(SLUG_VIOLATION));

    assertThatThrownBy(() -> creating.create(ADMIN, newRoute("hue-to-hoi-an")))
        .isInstanceOf(ConflictException.class)
        .satisfies(
            e -> {
              var problem = (BusinessException) e;
              assertThat(problem.getCode()).isEqualTo(ErrorCode.ROUTE_SLUG_TAKEN);
              assertThat(problem.getProperties()).containsEntry("slug", "hue-to-hoi-an");
            });
    verify(events, never()).publishEvent(any());
    verify(redirects, never()).deleteSlugs(anyMap());
  }

  @Test
  void create_stoppedByAnotherConstraint_letsItsErrorThrough() {
    AdminRouteService creating =
        new AdminRouteService(repository, routes, redirects, images, events, CLOCK);
    givenTheSiteAndThePlaces();
    var violation =
        violation("ERROR: insert violates foreign key constraint \"fk_routes_origin_place\"");
    when(routes.saveAndFlush(any())).thenThrow(violation);

    assertThatThrownBy(() -> creating.create(ADMIN, newRoute("hue-to-hoi-an"))).isSameAs(violation);
    verify(events, never()).publishEvent(any());
  }

  private void givenTheSiteAndThePlaces() {
    when(repository.locales()).thenReturn(List.of("en", "vi"));
    when(repository.vehicleTypes()).thenReturn(List.of("seat-4", "seat-7"));
    when(repository.lockPlaces(any())).thenReturn(Set.of(FIRST, SECOND));
  }

  /** Tuyến Ẩn từ {@code FIRST} tới {@code SECOND}, không giá, bản en Đã đăng với {@code slug}. */
  private static RouteInput newRoute(String slug) {
    Map<String, RouteTranslationInput> translations = new LinkedHashMap<>();
    translations.put(
        "en",
        new RouteTranslationInput(
            "PUBLISHED",
            slug,
            "Hue to Hoi An",
            "Hue to Hoi An",
            "By car.",
            null,
            List.of(),
            List.of()));
    translations.put(
        "vi",
        new RouteTranslationInput("DRAFT", null, null, null, null, null, List.of(), List.of()));
    return new RouteInput(
        FIRST,
        SECOND,
        BigDecimal.valueOf(120),
        BigDecimal.valueOf(180),
        List.of(),
        false,
        null,
        List.of(),
        translations);
  }

  private static DataIntegrityViolationException violation(String postgresMessage) {
    return new DataIntegrityViolationException(
        "could not execute statement", new SQLException(postgresMessage, "23505"));
  }

  private static Map<String, String> slugs(String... localeThenSlug) {
    Map<String, String> slugs = new LinkedHashMap<>();
    for (int i = 0; i < localeThenSlug.length; i += 2) {
      slugs.put(localeThenSlug[i], localeThenSlug[i + 1]);
    }
    return slugs;
  }
}
