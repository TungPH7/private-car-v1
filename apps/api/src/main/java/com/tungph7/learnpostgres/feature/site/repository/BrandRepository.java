package com.tungph7.learnpostgres.feature.site.repository;

import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.tungph7.learnpostgres.common.jdbc.RecordRowMapper;
import com.tungph7.learnpostgres.feature.site.dto.AdminBrand;

/**
 * Thương hiệu: tên, email và {@code brand_version} của dòng duy nhất {@code app.site_settings}
 * (V21, V25). SQL thẳng, không qua entity.
 */
@Repository
public class BrandRepository {

  private final JdbcClient jdbc;

  public BrandRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  /** Thương hiệu đang dùng. */
  public AdminBrand find() {
    return jdbc.sql(
            """
            SELECT brand_name, contact_email AS email, brand_version AS version,
                   brand_saved_at AS saved_at
            FROM app.site_settings
            WHERE id = 1
            """)
        .query(RecordRowMapper.of(AdminBrand.class))
        .single();
  }

  /**
   * {@code brand_version} đang lưu, và khóa dòng tới hết transaction: hai lần lưu cùng lúc chạy lần
   * lượt, và lần sau thấy version của lần trước.
   */
  public long lockVersion() {
    return jdbc.sql("SELECT brand_version FROM app.site_settings WHERE id = 1 FOR UPDATE")
        .query(Long.class)
        .single();
  }

  /**
   * Ghi tên và email, và tăng {@code brand_version}. Không đụng {@code version}, là số của theme
   * dịp lễ (NFR7).
   *
   * @param email {@code null}: bỏ email
   * @param savedBy tài khoản lưu, ghi vào {@code updated_by}
   * @return thương hiệu vừa lưu
   */
  public AdminBrand save(String brandName, String email, UUID savedBy) {
    return jdbc.sql(
            """
            UPDATE app.site_settings
            SET brand_name = :brandName,
                contact_email = :email,
                brand_version = brand_version + 1,
                brand_saved_at = now(),
                updated_by = :savedBy
            WHERE id = 1
            RETURNING brand_name, contact_email AS email, brand_version AS version,
                      brand_saved_at AS saved_at
            """)
        .param("brandName", brandName)
        .param("email", email)
        .param("savedBy", savedBy.toString())
        .query(RecordRowMapper.of(AdminBrand.class))
        .single();
  }
}
