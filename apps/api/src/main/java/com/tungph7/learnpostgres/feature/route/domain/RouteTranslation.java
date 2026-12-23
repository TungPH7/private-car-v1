package com.tungph7.learnpostgres.feature.route.domain;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * Một dòng của {@code app.route_translations}, hay của {@code app.tour_translations} (V23) có cùng
 * cột: trang của một tuyến hay tour ở một ngôn ngữ (V22, ADR-0005). Giá trị bất biến: đổi một bản
 * dịch là thay cả giá trị, nên {@link Route} so được bản cũ với bản mới và chỉ ghi ngôn ngữ đổi.
 *
 * <p>Chữ đã chuẩn hóa (NFR11): không khoảng trắng đầu và cuối, ô trống là {@code null}. Bản Đã đăng
 * có đủ slug, tên, title và meta description, như CHECK của V22.
 */
@Embeddable
public class RouteTranslation {

  /** Trạng thái của bản dịch: chỉ bản Đã đăng có trên web. */
  public enum Status {
    DRAFT,
    PUBLISHED
  }

  @Enumerated(EnumType.STRING)
  @Column(name = "status", nullable = false, length = 16)
  private Status status;

  /** Lần đầu bản dịch được đăng; giữ nguyên khi về Nháp rồi đăng lại. */
  @Column(name = "published_at")
  private Instant publishedAt;

  @Column(name = "slug", length = 100)
  private String slug;

  @Column(name = "name", length = 120)
  private String name;

  @Column(name = "seo_title", length = 120)
  private String seoTitle;

  @Column(name = "seo_description", length = 320)
  private String seoDescription;

  @Column(name = "intro", length = 5000)
  private String intro;

  @JdbcTypeCode(SqlTypes.ARRAY)
  @Column(name = "included", nullable = false, columnDefinition = "text[]")
  private List<String> included = new ArrayList<>();

  @JdbcTypeCode(SqlTypes.ARRAY)
  @Column(name = "excluded", nullable = false, columnDefinition = "text[]")
  private List<String> excluded = new ArrayList<>();

  protected RouteTranslation() {
    // for JPA
  }

  /**
   * @param text nội dung của form
   * @param publishedAt lần đầu bản dịch được đăng; {@code null}: chưa từng đăng
   */
  public RouteTranslation(RouteContent.Translation text, Instant publishedAt) {
    this.status = text.status();
    this.publishedAt = publishedAt;
    this.slug = text.slug();
    this.name = text.name();
    this.seoTitle = text.seoTitle();
    this.seoDescription = text.seoDescription();
    this.intro = text.intro();
    this.included = new ArrayList<>(text.included());
    this.excluded = new ArrayList<>(text.excluded());
  }

  /**
   * Bản dịch mà {@code text} cho sau bản {@code previous}: {@code published_at} là lần đầu bản dịch
   * được đăng, nên giữ nguyên khi về Nháp hay đăng lại, và là {@code now} khi bản này được đăng lần
   * đầu.
   *
   * @param previous bản đang lưu; {@code null}: chưa có
   */
  public static RouteTranslation after(
      RouteTranslation previous, RouteContent.Translation text, Instant now) {
    Instant publishedAt = previous == null ? null : previous.publishedAt;
    if (publishedAt == null && text.status() == Status.PUBLISHED) {
      publishedAt = now;
    }
    return new RouteTranslation(text, publishedAt);
  }

  /** Bản Nháp không có chữ nào và chưa từng được đăng: không cần dòng nào. */
  public boolean isBlank() {
    return status == Status.DRAFT
        && publishedAt == null
        && slug == null
        && name == null
        && seoTitle == null
        && seoDescription == null
        && intro == null
        && included.isEmpty()
        && excluded.isEmpty();
  }

  public Status getStatus() {
    return status;
  }

  public Instant getPublishedAt() {
    return publishedAt;
  }

  public String getSlug() {
    return slug;
  }

  public String getName() {
    return name;
  }

  public String getSeoTitle() {
    return seoTitle;
  }

  public String getSeoDescription() {
    return seoDescription;
  }

  public String getIntro() {
    return intro;
  }

  public List<String> getIncluded() {
    return List.copyOf(included);
  }

  public List<String> getExcluded() {
    return List.copyOf(excluded);
  }

  @Override
  public boolean equals(Object o) {
    if (this == o) {
      return true;
    }
    if (!(o instanceof RouteTranslation that)) {
      return false;
    }
    return status == that.status
        && Objects.equals(publishedAt, that.publishedAt)
        && Objects.equals(slug, that.slug)
        && Objects.equals(name, that.name)
        && Objects.equals(seoTitle, that.seoTitle)
        && Objects.equals(seoDescription, that.seoDescription)
        && Objects.equals(intro, that.intro)
        && Objects.equals(included, that.included)
        && Objects.equals(excluded, that.excluded);
  }

  @Override
  public int hashCode() {
    return Objects.hash(
        status, publishedAt, slug, name, seoTitle, seoDescription, intro, included, excluded);
  }

  /** Không in chữ: log không có nội dung (NFR20). */
  @Override
  public String toString() {
    return "RouteTranslation{status=%s, hasSlug=%s, publishedOnce=%s}"
        .formatted(status, slug != null, publishedAt != null);
  }
}
