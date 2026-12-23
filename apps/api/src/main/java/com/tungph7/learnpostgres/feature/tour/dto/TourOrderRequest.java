package com.tungph7.learnpostgres.feature.tour.dto;

import java.util.List;
import java.util.UUID;

import jakarta.validation.constraints.NotNull;

/**
 * Body của {@code PUT /api/v1/admin/tour-order} (API Contract "Tour của admin" của plan PCAR-104).
 *
 * @param tourIds mọi tour, mỗi tour một lần, theo thứ tự mới trên web
 */
public record TourOrderRequest(@NotNull List<@NotNull UUID> tourIds) {}
