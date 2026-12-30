package com.tungph7.learnpostgres.feature.fleet.dto;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Chữ viết trên admin, kèm ngôn ngữ của nó ({@code TextInLocale} của API Contract,
 * docs/specs/PCAR-154/plan.md).
 *
 * @param text chữ thuần, không phải HTML
 * @param locale {@code en} khi ngôn ngữ được hỏi chưa có bản đó
 */
public record TextInLocale(
    @Schema(example = "Toyota Vios, Hyundai Accent or similar") String text,
    @Schema(example = "en") String locale) {}
