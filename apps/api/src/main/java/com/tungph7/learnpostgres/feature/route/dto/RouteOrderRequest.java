package com.tungph7.learnpostgres.feature.route.dto;

import java.util.List;
import java.util.UUID;

import jakarta.validation.constraints.NotNull;

/**
 * Body của {@code PUT /api/v1/admin/route-order} (API Contract "Tuyến của admin" của plan PCAR-52).
 *
 * @param routeIds mọi tuyến, mỗi tuyến một lần, theo thứ tự mới trên web
 */
public record RouteOrderRequest(@NotNull List<@NotNull UUID> routeIds) {}
