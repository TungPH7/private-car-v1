package com.tungph7.learnpostgres.feature.route.dto;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * {@code RouteTranslationInput} của API Contract "Tuyến của admin" (docs/specs/PCAR-52/plan.md):
 * trang của một tuyến ở một ngôn ngữ, như form gửi. {@code AdminRouteService} bỏ khoảng trắng đầu
 * và cuối, đổi ô trống thành {@code null} và bỏ dòng trống của {@code included}, {@code excluded}
 * (NFR11), rồi kiểm theo AC41 và NFR10.
 *
 * @param status {@code DRAFT} hay {@code PUBLISHED}; chỉ bản Đã đăng có trên web
 * @param slug tối đa 100 ký tự, {@code ^[a-z0-9]+(-[a-z0-9]+)*$}; bắt buộc khi Đã đăng
 * @param name tên tuyến, H1 của trang; tối đa 120; bắt buộc khi Đã đăng
 * @param seoTitle title; tối đa 120; bắt buộc khi Đã đăng
 * @param seoDescription meta description; tối đa 320; bắt buộc khi Đã đăng
 * @param intro đoạn giới thiệu, chữ thuần, dòng trống tách đoạn; tối đa 5.000
 * @param included giá gồm: tối đa 30 dòng, mỗi dòng 1–200 ký tự
 * @param excluded giá không gồm, như {@code included}
 */
public record RouteTranslationInput(
    @Schema(
            requiredMode = Schema.RequiredMode.REQUIRED,
            allowableValues = {"DRAFT", "PUBLISHED"})
        String status,
    @Schema(nullable = true, example = "hue-to-hoi-an", maxLength = 100) String slug,
    @Schema(nullable = true, example = "Hue to Hoi An", maxLength = 120) String name,
    @Schema(nullable = true, example = "Hue to Hoi An by private car", maxLength = 120)
        String seoTitle,
    @Schema(
            nullable = true,
            example = "Private car from Hue to Hoi An over the Hai Van Pass.",
            maxLength = 320)
        String seoDescription,
    @Schema(nullable = true, maxLength = 5000) String intro,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "[\"Fuel and driver\"]")
        List<String> included,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "[\"Entrance tickets\"]")
        List<String> excluded) {}
