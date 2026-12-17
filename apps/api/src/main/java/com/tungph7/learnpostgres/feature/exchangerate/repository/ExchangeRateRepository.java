package com.tungph7.learnpostgres.feature.exchangerate.repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Types;
import java.time.OffsetDateTime;
import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.tungph7.learnpostgres.feature.exchangerate.dto.ExchangeRateResponse;

/**
 * Tỷ giá USD: dòng duy nhất ({@code id = 1}) của {@code app.usd_exchange_rate} (V22). SQL thẳng,
 * không qua entity. {@code updated_at} do trigger {@code app.set_updated_at()} đặt.
 */
@Repository
public class ExchangeRateRepository {

  private final JdbcClient jdbc;

  public ExchangeRateRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  /** Tỷ giá đang lưu, với {@code version} và lúc lưu gần nhất. */
  public ExchangeRateResponse find() {
    return jdbc.sql(
            """
            SELECT vnd_per_usd, version, updated_at
            FROM app.usd_exchange_rate
            WHERE id = 1
            """)
        .query(ExchangeRateRepository::exchangeRate)
        .single();
  }

  /**
   * Lưu tỷ giá khi {@code version} của dòng còn đúng số mà form đã đọc, và tăng {@code version}.
   *
   * @param vndPerUsd số đồng cho 1 USD, hay {@code null} để xóa
   * @param version {@code version} mà form đã đọc
   * @param updatedBy tài khoản lưu, ghi vào {@code updated_by}
   * @return tỷ giá vừa lưu; rỗng khi {@code version} đã đổi, và khi đó không gì được ghi
   */
  public Optional<ExchangeRateResponse> update(Integer vndPerUsd, long version, String updatedBy) {
    return jdbc.sql(
            """
            UPDATE app.usd_exchange_rate
            SET vnd_per_usd = :vndPerUsd,
                updated_by = :updatedBy,
                version = version + 1
            WHERE id = 1 AND version = :version
            RETURNING vnd_per_usd, version, updated_at
            """)
        .param("vndPerUsd", vndPerUsd, Types.INTEGER)
        .param("updatedBy", updatedBy)
        .param("version", version)
        .query(ExchangeRateRepository::exchangeRate)
        .optional();
  }

  private static ExchangeRateResponse exchangeRate(ResultSet rs, int rowNum) throws SQLException {
    return new ExchangeRateResponse(
        rs.getObject("vnd_per_usd", Integer.class),
        rs.getLong("version"),
        rs.getObject("updated_at", OffsetDateTime.class).toInstant());
  }
}
